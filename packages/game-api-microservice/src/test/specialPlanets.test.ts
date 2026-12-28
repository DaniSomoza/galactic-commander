import StatusCodes from 'http-status-codes'

import linkSpecialPlanetUnits from 'game-engine/dist/application/universe/linkSpecialPlanetUnits'
import specialPlanets from 'game-engine/dist/assets/planets/specialPlanets'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import UnitModel from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'
import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceSpaceshipUnit } from 'game-engine/dist/test/mocks/unitMocks'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

const [arrakisContent] = specialPlanets
const { name, description, resourceQuality, units } = arrakisContent
const [fremen, , sandworm] = units
const arrakis = AVAILABLE_PLANET_TEST_1.coordinates
const home = PRINCIPAL_PLANET_TEST_1.coordinates

function call(method: 'GET' | 'POST', url: string, body?: object) {
  return testServer.server.inject({
    method,
    url,
    headers: { authorization: getTestAuthHeader() },
    ...(body ? { body } : {})
  })
}

async function addArrakis({ isOwned = false, isExplored = true } = {}) {
  await UnitModel.insertMany(units)
  const { player } = await getTestPlayer()
  const playerId = String(player._id)
  const { _id } = await PlanetModel.findOneAndUpdate(
    { coordinates: arrakis },
    {
      name,
      description,
      resourceQuality,
      isSpecial: true,
      ownerId: isOwned ? playerId : null,
      exploredBy: isExplored ? [playerId] : []
    }
  ).orFail()
  await linkSpecialPlanetUnits([arrakisContent])
  if (isOwned) {
    await PlayerModel.updateOne({ _id: playerId }, { $addToSet: { 'planets.colonies': _id } })
  }
}

async function readGalaxy() {
  const { galaxy, sector, system } = arrakis
  const response = await call('GET', `/galaxy?galaxy=${galaxy}&sector=${sector}&system=${system}`)
  expect(response.statusCode).toBe(StatusCodes.OK)
  return response
    .json()
    .planets.find((planet: { coordinates: object }) =>
      expect.objectContaining(arrakis).asymmetricMatch(planet.coordinates)
    )
}

const build = (unitName: string, planetCoordinates = arrakis) =>
  call('POST', '/units', { planetCoordinates, unitName, amount: 2 })
const buildOrders = () => getTaskModel().countDocuments({ type: /BUILD_UNITS/ })

describe('galaxy', () => {
  it('hides that an unexplored planet is special', async () => {
    await addArrakis({ isExplored: false })
    const planet = await readGalaxy()
    expect(planet).toMatchObject({ name: '', isSpecial: false, resourceQuality: 0, units: [] })
    expect(JSON.stringify(planet)).not.toContain('ARRAKIS')
  })

  it('shows its name and description after exploring it, but not internal ids', async () => {
    await addArrakis()
    expect(await readGalaxy()).toMatchObject({
      name,
      description,
      resourceQuality: 1_000,
      isSpecial: true,
      units: []
    })
  })
})

it('gives the units of the planet to its owner', async () => {
  await addArrakis({ isOwned: true })
  const { colonies } = (await call('GET', '/player')).json().player.planets
  const planet = colonies.find((colony: { name: string }) => colony.name === name)
  expect(planet.units.map((unit: { name: string }) => unit.name)).toEqual(
    units.map((unit) => unit.name)
  )
  expect(planet.units[0]).not.toHaveProperty('_id')
})

describe('build', () => {
  it('orders the units of the planet and adds them to its queue', async () => {
    await addArrakis({ isOwned: true })
    expect((await build(fremen.name)).statusCode).toBe(StatusCodes.CREATED)
    const queue = await call('POST', '/units/queue', {
      planetCoordinates: arrakis,
      unitType: 'DEFENSE',
      buildUnitsQueue: [{ unitName: sandworm.name, amount: 2 }]
    })
    expect(queue.statusCode).toBe(StatusCodes.OK)
    expect(await buildOrders()).toBe(2)
  })

  it('rejects them on another planet of the player', async () => {
    await addArrakis({ isOwned: true })
    expect((await build(fremen.name, home)).statusCode).toBe(StatusCodes.NOT_FOUND)
    expect(await buildOrders()).toBe(0)
  })

  it('rejects them if the player does not own the planet', async () => {
    await addArrakis()
    expect((await build(fremen.name)).statusCode).toBe(StatusCodes.CONFLICT)
    expect(await buildOrders()).toBe(0)
  })
})

// The API accepts any unit, because it can be available when the order is executed. The answers
// repeat what the player wrote and nothing that they do not know.
it('never describes a special unit through the fleet orders', async () => {
  await addArrakis({ isExplored: false })
  const response = await call('POST', '/fleet/deploy', {
    fromPlanetCoordinates: home,
    toPlanetCoordinates: arrakis,
    fleetUnits: [
      { unitName: testRaceSpaceshipUnit.name, amount: 1 },
      { unitName: fremen.name, amount: 1 }
    ],
    resources: 0
  })
  expect(response.statusCode).toBe(StatusCodes.CREATED)
  const { task } = response.json()
  const unknown = { unit: { name: fremen.name }, amount: 1 }
  expect(task.data.units[1]).toEqual(unknown)

  const readTask = () => call('GET', `/task?taskId=${task.taskId}`)
  const readLog = (query: string) => call('GET', '/tasks' + query)
  const logged = { unit: { name: fremen.name, type: fremen.type, isHero: false }, amount: 1 }
  const check = async (query: string) => {
    expect((await readTask()).json().task.data.units[1]).toEqual(unknown)
    const [entry] = (await readLog(query)).json().tasks
    expect(entry.details.units[1]).toEqual(logged)
    expect(entry.details.toPlanet).toMatchObject({ name: '', coordinates: arrakis })
  }
  await check('?status=PENDING')
  await getTaskModel().updateOne({ _id: task.taskId }, { status: 'ERROR', processedAt: 1000 })
  await check('?status=ERROR')

  const stranger = { authorization: getTestAuthHeader('stranger', 'stranger@test.com') }
  const url = `/task?taskId=${task.taskId}`
  const foreign = await testServer.server.inject({ method: 'GET', url, headers: stranger })
  expect(foreign.statusCode).toBe(StatusCodes.NOT_FOUND)
})

it('keeps the special units in the log after losing their planet', async () => {
  await addArrakis({ isOwned: true })
  const { statusCode } = await call('POST', '/units', {
    planetCoordinates: arrakis,
    unitName: fremen.name,
    amount: 2
  })
  expect(statusCode).toBe(StatusCodes.CREATED)
  await getTaskModel().updateMany({}, { status: 'PROCESSED', processedAt: 1000 })
  await PlanetModel.updateOne({ coordinates: arrakis }, { ownerId: null })
  await PlayerModel.updateMany({}, { 'planets.colonies': [] })
  const [entry] = (await call('GET', '/tasks')).json().tasks
  expect(entry.details.units).toEqual([
    { unit: { name: fremen.name, type: 'TROOP', isHero: false }, amount: 2 }
  ])
})
