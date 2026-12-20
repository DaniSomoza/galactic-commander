import getBaseFleetSpeed from '../domain/fleets/getBaseFleetSpeed'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import {
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit,
  testRaceDefenseUnit
} from './mocks/unitMocks'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import { Types } from 'mongoose'

const ships = { unitName: testRaceSpaceshipUnit.name, amount: 2 }
const troops = { unitName: testRaceTroopUnit.name, amount: 15 }
const manifest = [ships, troops]
const tasks = getTaskModel()
const fighters = { unitName: testRaceProbeUnit.name, amount: 5 }
async function setup(explored = true, withFighters = false) {
  const ctx = await getFleetTestContext()
  const { player, fromPlanet, toPlanet, universe } = ctx
  const id = player._id.toString()
  fromPlanet.resources = 3000
  fromPlanet.lastResourceProductionTime = universe.lastProcessedTime
  fromPlanet.exploredBy = [id]
  toPlanet.resources = 50
  toPlanet.ownerId = new Types.ObjectId().toString()
  toPlanet.exploredBy = [explored ? id : toPlanet.ownerId]
  await fromPlanet.save()
  await toPlanet.save()
  await addUnitsToPlanet(player, fromPlanet, [
    ...manifest,
    ...(withFighters ? [fighters] : []),
    { unitName: testRaceDefenseUnit.name, amount: 1 }
  ])
  return ctx
}

it('deploys to a foreign planet exactly once, merges the garrison and allows departure without foreign cargo', async () => {
  const ctx = await setup()
  const { player, fromPlanet, toPlanet, universe } = ctx
  const id = player._id.toString()
  const stationed = () =>
    playerUnitsRepository.findPlayerUnitsInThePlanet(id, toPlanet._id.toString())
  await addUnitsToPlanet(player, toPlanet, [{ ...ships, amount: 1 }])
  const start = await createStartFleetTestTask(ctx, manifest, 'DEPLOY_FLEET_TYPE', 1600)
  await processTestTasks([start], universe)
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBe(1400)
  expect(
    (await playerUnitsRepository.findPlayerUnitsInThePlanet(id, fromPlanet._id.toString()))!.units
  ).toHaveLength(1)
  const [fleet] = await fleetRepository.findFleetsByPlayerId(id)
  expect(fleet.resources).toBe(1600)
  const finish = (await tasks.findById(fleet.taskId))!
  await processTestTasks([finish], universe)
  await processTestTasks([finish], universe)
  expect((await stationed())!.units.map((u) => u.amount)).toEqual([3, 15])
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({
    resources: 1650,
    ownerId: toPlanet.ownerId
  })
  expect(await fleetRepository.countActive(id)).toBe(0)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
  const reverse = { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet }
  const theft = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE', 1)
  await processTestTasks([theft], universe)
  expect((await tasks.findById(theft._id))!.errorCode).toBe('INVALID_RESOURCES')
  const leave = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE')
  await processTestTasks([leave], universe)
  expect((await tasks.findById(leave._id))!.status).toBe('PROCESSED')
  expect((await stationed())!.units.map((u) => u.amount)).toEqual([1])
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(1650)
})

it.each([
  { explored: false, units: manifest, resources: 0, code: 'UNEXPLORED_DESTINATION' },
  { explored: true, units: manifest, resources: 2001, code: 'INVALID_FLEET_RESOURCES_CAPACITY' },
  { explored: true, units: manifest, resources: 3001, code: 'INVALID_RESOURCES' },
  {
    explored: true,
    units: [{ ...ships, amount: 1 }, troops],
    resources: 0,
    code: 'INVALID_AMOUNT_OF_TROOPS'
  },
  { explored: true, units: [troops], resources: 0, code: 'INVALID_UNITS_IN_THE_PLANET' },
  {
    explored: true,
    units: [ships, { unitName: testRaceDefenseUnit.name, amount: 1 }],
    resources: 0,
    code: 'INVALID_UNITS_IN_THE_PLANET'
  }
])('rejects $code before departure', async ({ explored, units, resources, code }) => {
  const ctx = await setup(explored)
  const start = await createStartFleetTestTask(ctx, units, 'DEPLOY_FLEET_TYPE', resources)
  await processTestTasks([start], ctx.universe)
  expect((await tasks.findById(start._id))!.errorCode).toBe(code)
  expect((await PlanetModel.findById(ctx.fromPlanet._id))!.resources).toBe(3000)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
})

it('creates the first garrison, applies the cargo bonus and keeps foreign units separate', async () => {
  const ctx = await setup()
  const { player, toPlanet, universe } = ctx
  await PlayerModel.updateOne(
    { _id: player._id },
    {
      $push: {
        perks: {
          type: 'Research',
          sourceName: 'cargo',
          sourceId: 'cargo',
          bonus: { FLEET_CARGO_BONUS: 10 }
        }
      }
    }
  )
  const other = await new PlayerUnitsModel({
    planet: toPlanet._id,
    player: toPlanet.ownerId,
    units: [{ unit: (await UnitModel.findOne({ name: ships.unitName }))!._id, amount: 7 }]
  }).save()
  const start = await createStartFleetTestTask(
    ctx,
    manifest,
    'DEPLOY_FLEET_TYPE',
    2200,
    universe.lastProcessedTime + 5000
  )
  await processTestTasks([start], universe)
  const finish = (await tasks.findOne({ parentTaskId: start._id.toString() }))!
  expect(finish).toBeTruthy()
  await processTestTasks([finish], universe)
  const stationed = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    toPlanet._id.toString()
  )
  expect(stationed!.units.map(({ amount }) => amount)).toEqual([2, 15])
  expect((await PlayerUnitsModel.findById(other._id))!.units[0].amount).toBe(7)
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(2250)
})

it('unloads into a neutral stockpile and can bring both deposited and existing resources home', async () => {
  const ctx = await setup()
  const { universe, player, fromPlanet, toPlanet } = ctx
  toPlanet.ownerId = null
  await toPlanet.save()
  const id = player._id.toString()
  async function land() {
    const [flight] = await fleetRepository.findFleetsByPlayerId(id)
    await processTestTasks([(await tasks.findById(flight.taskId))!], universe)
  }
  const out = await createStartFleetTestTask(ctx, manifest, 'DEPLOY_FLEET_TYPE', 1600)
  await processTestTasks([out], universe)
  await land()
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(1650)
  const reverse = { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet }
  const excess = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE', 1651)
  await processTestTasks([excess], universe)
  expect((await tasks.findById(excess._id))!.errorCode).toBe('INVALID_RESOURCES')
  const back = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE', 1650)
  await processTestTasks([back], universe)
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(0)
  await land()
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBe(
    3050 + (universe.lastProcessedTime - 1000) / 1000
  )
  expect(await fleetRepository.countActive(id)).toBe(0)
})

it('rejects a scheduled pickup when another player has colonized the origin', async () => {
  const ctx = await setup()
  const { universe, player, fromPlanet, toPlanet } = ctx
  const owner = toPlanet.ownerId
  toPlanet.ownerId = null
  await toPlanet.save()
  await addUnitsToPlanet(player, toPlanet, manifest)
  const back = await createStartFleetTestTask(
    { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet },
    manifest,
    'DEPLOY_FLEET_TYPE',
    50,
    universe.lastProcessedTime + 5000
  )
  toPlanet.ownerId = owner
  await toPlanet.save()
  await processTestTasks([back], universe)
  expect((await tasks.findById(back._id))!.errorCode).toBe('INVALID_RESOURCES')
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(50)
})

it.each([
  { fleet: [fighters], error: null, duration: 1400000 },
  { fleet: [ships, fighters], error: null, duration: 1400000 },
  { fleet: [ships, fighters], speed: 0, error: 'INVALID_AMOUNT_OF_STAR_FIGHTERS' },
  {
    fleet: [{ ...ships, amount: 1 }, { ...fighters, amount: 2 }, troops],
    error: 'INVALID_AMOUNT_OF_TROOPS'
  },
  { fleet: [ships, { ...fighters, amount: 4 }, troops], error: null }
])(
  'checks carrier berths and troop seats independently for $fleet',
  async ({ fleet, error, speed = 50, duration = 35000 }) => {
    const ctx = await setup(true, true)
    await UnitModel.updateOne({ name: ships.unitName }, { 'stats.starFighterCapacity': 2 })
    // A fighter cannot supply its own berth or carry troops, even with bad catalog data.
    await UnitModel.updateOne(
      { name: fighters.unitName },
      {
        subtype: 'STAR_FIGHTER',
        'stats.speed': speed,
        'stats.starFighterCapacity': 999,
        'stats.troopsCapacity': 999
      }
    )
    const task = await createStartFleetTestTask(ctx, fleet, 'DEPLOY_FLEET_TYPE')
    await processTestTasks([task], ctx.universe)
    const flights = await fleetRepository.findFleetsByPlayerId(ctx.player._id.toString())
    if (error) {
      expect((await tasks.findById(task._id))!.errorCode).toBe(error)
      expect(flights).toHaveLength(0)
    } else {
      expect(flights[0].duration).toBe(duration)
    }
  }
)

it('boards the slowest groups first regardless of selection order', () => {
  const carrier = {
    unit: {
      ...testRaceSpaceshipUnit,
      stats: { ...testRaceSpaceshipUnit.stats, starFighterCapacity: 3 }
    },
    amount: 1
  }
  const group = (speed: number, amount: number) => ({
    unit: {
      ...testRaceProbeUnit,
      subtype: 'STAR_FIGHTER' as const,
      stats: { ...testRaceProbeUnit.stats, speed }
    },
    amount
  })
  const fleet = [group(50, 2), carrier, group(0, 1), group(45, 2)]
  expect(getBaseFleetSpeed(fleet)).toBe(50)
  expect(getBaseFleetSpeed([...fleet].reverse())).toBe(50)
  expect(getBaseFleetSpeed([...fleet, group(0, 1)])).toBe(45)
})
