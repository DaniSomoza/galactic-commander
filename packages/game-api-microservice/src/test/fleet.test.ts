import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import StatusCodes from 'http-status-codes'

import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import {
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from 'game-engine/dist/test/mocks/unitMocks'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import {
  PENDING_TASK_STATUS,
  START_FLEET_TASK_TYPE,
  StartFleetTaskType
} from 'game-engine/dist/domain/types/ITask'

import { testServer } from './helpers/testServer'
import { addTestUnitsToPlanet, getTestAuthHeader, getTestPlayer } from './helpers/testData'

const EXPLORE_PLANET_URL = '/fleet/explorePlanet'

function explorePlanetRequest(body: object, authorization = getTestAuthHeader()) {
  return testServer.server.inject({
    method: 'POST',
    url: EXPLORE_PLANET_URL,
    headers: { authorization },
    body
  })
}

const validExploreData = {
  fromPlanetCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates,
  toPlanetCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
  fleetUnits: [{ unitName: testRaceProbeUnit.name, amount: 1 }]
}

describe('explore planet fleet', () => {
  it('creates a new valid explore planet task', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 2 }
    ])

    const { player } = await getTestPlayer()

    const response = await explorePlanetRequest(validExploreData)

    expect(response.statusCode).toEqual(StatusCodes.CREATED)

    const { task: taskCreated } = JSON.parse(response.body)

    expect(taskCreated.type).toEqual(START_FLEET_TASK_TYPE)
    expect(taskCreated.status).toEqual(PENDING_TASK_STATUS)
    expect(taskCreated.data.playerId).toEqual(player._id.toString())
    expect(taskCreated.data.fleetType).toEqual('EXPLORE_FLEET_TYPE')
    expect(taskCreated.data.resources).toEqual(0)
    expect(taskCreated.data.units).toHaveLength(1)
    expect(taskCreated.data.units[0].unit.name).toEqual(testRaceProbeUnit.name)
    expect(taskCreated.data.units[0].amount).toEqual(1)
    expect(taskCreated.executeTaskAt).toEqual(null)

    const startFleetTask = await taskRepository.findTaskById<StartFleetTaskType>(taskCreated.taskId)

    expect(startFleetTask?.type).toEqual(START_FLEET_TASK_TYPE)
    expect(startFleetTask?.status).toEqual(PENDING_TASK_STATUS)
  })

  it('creates an automatic exploration', async () => {
    const response = await explorePlanetRequest({ ...validExploreData, isAutomatic: true })
    expect(response.statusCode).toEqual(StatusCodes.CREATED)
    expect(response.json().task.data.isAutomatic).toBe(true)
  })

  it('only explorations can be automatic', async () => {
    const response = await testServer.server.inject({
      method: 'POST',
      url: '/fleet/attack',
      headers: { authorization: getTestAuthHeader() },
      body: { ...validExploreData, resources: 0, isAutomatic: true }
    })
    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    expect(
      (await explorePlanetRequest({ ...validExploreData, isAutomatic: 'always' })).statusCode
    ).toEqual(StatusCodes.BAD_REQUEST)
  })

  it('returns a validation error if no fleet units are provided', async () => {
    const response = await explorePlanetRequest({ ...validExploreData, fleetUnits: [] })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })

  it('returns a validation error for invalid coordinates', async () => {
    const response = await explorePlanetRequest({
      ...validExploreData,
      toPlanetCoordinates: { galaxy: 0, sector: 1, system: 1, planet: 1 }
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })

  it('returns error if the target planet is the origin planet', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 2 }
    ])

    const response = await explorePlanetRequest({
      ...validExploreData,
      toPlanetCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    expect(JSON.parse(response.body).error).toEqual('invalid planet')
  })

  it('creates the task even if the player has no units in the planet (validated by the engine)', async () => {
    const response = await explorePlanetRequest(validExploreData)

    expect(response.statusCode).toEqual(StatusCodes.CREATED)
    expect(JSON.parse(response.body).task.status).toEqual(PENDING_TASK_STATUS)
  })

  it('creates a scheduled explore planet task', async () => {
    const executeTaskAt = new Date().getTime() + 60_000

    const response = await explorePlanetRequest({ ...validExploreData, executeTaskAt })

    expect(response.statusCode).toEqual(StatusCodes.CREATED)

    const { task: taskCreated } = JSON.parse(response.body)

    expect(taskCreated.status).toEqual(PENDING_TASK_STATUS)
    expect(taskCreated.executeTaskAt).toEqual(getSecond(executeTaskAt))
  })

  it('returns error if the task is scheduled in the past', async () => {
    const response = await explorePlanetRequest({
      ...validExploreData,
      executeTaskAt: new Date().getTime() - 60_000
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    expect(JSON.parse(response.body).error).toEqual('invalid schedule')
  })

  it('returns error if the unit does not exist', async () => {
    const response = await explorePlanetRequest({
      ...validExploreData,
      fleetUnits: [{ unitName: 'INVALID_UNIT_NAME', amount: 1 }]
    })

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(JSON.parse(response.body).error).toEqual('invalid unit')
  })

  it('returns error if the fleet contains non probe units', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 1 },
      { unitName: testRaceSpaceshipUnit.name, amount: 1 },
      { unitName: testRaceTroopUnit.name, amount: 1 }
    ])

    const response = await explorePlanetRequest({
      ...validExploreData,
      fleetUnits: [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceSpaceshipUnit.name, amount: 1 }
      ]
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    expect(JSON.parse(response.body).error).toEqual('invalid explore fleet units')
  })

  it('returns error if more than one probe is sent', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 2 }
    ])

    const response = await explorePlanetRequest({
      ...validExploreData,
      fleetUnits: [{ unitName: testRaceProbeUnit.name, amount: 2 }]
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    expect(JSON.parse(response.body).error).toEqual('invalid explore fleet units')
  })

  it('returns a validation error if resources are included in the explore fleet', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 1 }
    ])

    const response = await explorePlanetRequest({ ...validExploreData, resources: 100 })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })

  it('creates the task even if the player has no fleet slots available (validated by the engine)', async () => {
    await addTestUnitsToPlanet(PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 2 }
    ])

    const { player } = await getTestPlayer()

    // active fleet
    await FleetModel.create({
      playerId: player._id.toString(),
      units: [],
      isReturning: false,
      isFinished: false,
      fromPlanet: player.planets.principal._id,
      toPlanet: player.planets.principal._id,
      arriveAt: 10_000,
      startedAt: 1_000,
      duration: 9_000,
      fleetType: 'EXPLORE_FLEET_TYPE',
      resources: 0
    })

    const response = await explorePlanetRequest(validExploreData)

    expect(response.statusCode).toEqual(StatusCodes.CREATED)
  })

  it('returns error for invalid player', async () => {
    const response = await explorePlanetRequest(
      validExploreData,
      getTestAuthHeader('invalid_username', 'invalid@test.com')
    )

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(JSON.parse(response.body).error).toEqual('invalid player')
  })
})

describe('deploy fleet', () => {
  const order = {
    ...validExploreData,
    resources: 500,
    fleetUnits: [
      { unitName: testRaceSpaceshipUnit.name, amount: 2 },
      { unitName: testRaceTroopUnit.name, amount: 8 }
    ]
  }
  function send(body: object, authorization = getTestAuthHeader()) {
    return testServer.server.inject({
      method: 'POST',
      url: '/fleet/deploy',
      headers: { authorization },
      body
    })
  }
  it('requires authentication, leaving personal discovery checks to the engine', async () => {
    expect((await send(order, '')).statusCode).toBe(StatusCodes.UNAUTHORIZED)
    const result = await send(order)
    expect(result.statusCode).toBe(201)
    expect(result.json().task.status).toBe('PENDING')
  })
  it('hides neutral stock and leaves orbital cargo checks to departure', async () => {
    const { player } = await getTestPlayer()
    const target = (await planetRepository.findPlanetByCoordinates(order.toPlanetCoordinates))!
    const home = (await planetRepository.findPlanetByCoordinates(order.fromPlanetCoordinates))!
    home.exploredBy.push(player._id.toString())
    await home.save()
    target.ownerId = null
    target.resources = 500
    target.exploredBy.push(player._id.toString())
    await target.save()
    const garrison = await addTestUnitsToPlanet(target.coordinates, order.fleetUnits)
    async function readStock() {
      const response = await testServer.server.inject({
        method: 'GET',
        url: '/player',
        headers: { authorization: getTestAuthHeader() }
      })
      return response.json().player.units[0]?.planet.resources
    }
    expect(await readStock()).toBeFalsy()
    const reverse = {
      ...order,
      fromPlanetCoordinates: order.toPlanetCoordinates,
      toPlanetCoordinates: order.fromPlanetCoordinates
    }
    expect((await send(reverse)).statusCode).toBe(201)
    garrison.units = []
    await garrison.save()
    expect(await readStock()).toBeFalsy()
    target.ownerId = '123456789012345678901234'
    await target.save()
    expect((await send(reverse)).statusCode).toBe(201)
  })
  it('queues loaded attacks for the authenticated sender', async () => {
    const { player } = await getTestPlayer()
    const target = (await planetRepository.findPlanetByCoordinates(order.toPlanetCoordinates))!
    const attack = (resources = 0) =>
      testServer.server.inject({
        method: 'POST',
        url: '/fleet/attack',
        headers: { authorization: getTestAuthHeader() },
        body: { ...order, resources, fleetUnits: [order.fleetUnits[0]] }
      })
    target.exploredBy = ['123456789012345678901234']
    await target.save()
    expect((await attack()).statusCode).toBe(201)
    target.exploredBy.push(String(player._id))
    await target.save()
    expect((await attack(1)).statusCode).toBe(201)
    const response = await attack()
    expect(response.statusCode).toBe(201)
    expect(response.json().task.data).toMatchObject({
      fleetType: 'ATTACK_FLEET_TYPE',
      resources: 0,
      playerId: String(player._id)
    })
  })

  it('accepts local transport and attack, rejects forged amounts and other local missions', async () => {
    const { player } = await getTestPlayer()
    const home = (await planetRepository.findPlanetByCoordinates(order.fromPlanetCoordinates))!
    home.exploredBy = [String(player._id)]
    await home.save()
    const body = { ...order, toPlanetCoordinates: order.fromPlanetCoordinates }
    function request(mission: string, extra: object = {}, token = getTestAuthHeader()) {
      return testServer.server.inject({
        method: 'POST',
        url: '/fleet/' + mission,
        headers: { authorization: token },
        body: { ...body, ...extra }
      })
    }
    expect((await request('transport', { deposit: 1 }, '')).statusCode).toBe(401)
    for (const invalid of [
      {},
      { deposit: 501 },
      { deposit: -1 },
      { deposit: 0.1 },
      { deposit: 1, playerId: String(player._id) }
    ]) {
      expect((await request('transport', invalid)).statusCode).toBe(400)
    }
    for (const mission of ['deploy', 'colonize']) {
      expect((await request(mission)).statusCode).toBe(400)
    }
    expect((await request('attack')).statusCode).toBe(201)
    const result = await request('transport', { deposit: 200 })
    expect(result.statusCode).toBe(201)
    expect(result.json().task.data).toMatchObject({
      fleetType: 'TRANSPORT_FLEET_TYPE',
      resources: 500,
      deposit: 200,
      playerId: String(player._id)
    })
    expect(await FleetModel.countDocuments()).toBe(0)
  })

  it('queues a conquest without troops, also from the target itself', async () => {
    const { player } = await getTestPlayer()
    // A principal planet is rejected by the engine: an error here would reveal it.
    await PlanetModel.updateMany({}, { isPrincipal: true, exploredBy: [] })
    const conquest = (extra: object = {}, authorization = getTestAuthHeader()) =>
      testServer.server.inject({
        method: 'POST',
        url: '/fleet/conquest',
        headers: { authorization },
        body: { ...order, ...extra }
      })
    expect((await conquest({}, '')).statusCode).toBe(401)
    expect((await conquest({ playerId: String(player._id) })).statusCode).toBe(400)
    const onlyTroops = await conquest({ fleetUnits: [order.fleetUnits[1]] })
    expect(onlyTroops.statusCode).toBe(400)
    const fleetUnits = [order.fleetUnits[0]]
    for (const extra of [{ fleetUnits }, { fromPlanetCoordinates: order.toPlanetCoordinates }]) {
      const response = await conquest(extra)
      expect(response.statusCode).toBe(201)
      expect(response.json().task).toMatchObject({
        status: 'PENDING',
        data: { fleetType: 'CONQUEST_FLEET_TYPE', playerId: String(player._id) }
      })
    }
    expect(await PlanetModel.countDocuments({ 'conquests.0': { $exists: true } })).toBe(0)
  })

  it('requires troops even for a pending colonization', async () => {
    const { player } = await getTestPlayer()
    const target = (await planetRepository.findPlanetByCoordinates(order.toPlanetCoordinates))!
    const colonize = (body = order) =>
      testServer.server.inject({
        method: 'POST',
        url: '/fleet/colonize',
        headers: { authorization: getTestAuthHeader() },
        body
      })
    target.exploredBy = ['123456789012345678901234']
    await target.save()
    expect((await colonize()).statusCode).toBe(201)
    target.exploredBy.push(String(player._id))
    await target.save()
    const noTroops = await colonize({ ...order, fleetUnits: [order.fleetUnits[0]] })
    expect(noTroops.statusCode).toBe(400)
    expect(noTroops.json().error).toBe('COLONIZATION_REQUIRES_TROOPS')
    const response = await colonize()
    expect(response.statusCode).toBe(201)
    expect(response.json().task).toMatchObject({
      status: 'PENDING',
      data: { fleetType: 'COLONIZE_FLEET_TYPE', playerId: String(player._id), resources: 500 }
    })
    expect(
      (await planetRepository.findPlanetByCoordinates(order.toPlanetCoordinates))!.ownerId
    ).toBeNull()
  })
  it('creates a deploy task with cargo without moving units in the API', async () => {
    const { player } = await getTestPlayer()
    const target = (await planetRepository.findPlanetByCoordinates(order.toPlanetCoordinates))!
    target.exploredBy.push(player._id.toString())
    await target.save()
    const result = await send(order)
    expect(result.statusCode).toBe(201)
    expect(result.json().task).toMatchObject({
      status: 'PENDING',
      data: {
        fleetType: 'DEPLOY_FLEET_TYPE',
        resources: 500,
        playerId: player._id.toString(),
        units: [{ amount: 2 }, { amount: 8 }]
      }
    })
    expect(await FleetModel.countDocuments()).toBe(0)
    expect((await send({ ...order, fleetUnits: [order.fleetUnits[1]] })).statusCode).toBe(400)
  })
  it.each([
    { resources: -1 },
    { resources: 0.5 },
    { fleetUnits: [order.fleetUnits[0], order.fleetUnits[0]] },
    { playerId: 'spoofed' },
    { fleetUnits: [{ unitName: testRaceSpaceshipUnit.name, amount: 0 }] }
  ])('rejects invalid manifest %j', async (patch) => {
    expect((await send({ ...order, ...patch })).statusCode).toBe(400)
  })
})

it('shows only the sender’s garrison and hides foreign resources and build queues', async () => {
  const { player } = await getTestPlayer()
  const target = (await planetRepository.findPlanetByCoordinates(
    validExploreData.toPlanetCoordinates
  ))!
  target.ownerId = '123456789012345678901234'
  target.exploredBy.push(player._id.toString())
  target.resources = 98765
  target.unitBuild.spaceships.queue.push({ unitName: testRaceProbeUnit.name, amount: 42 })
  await target.save()
  await addTestUnitsToPlanet(target.coordinates, [
    { unitName: testRaceSpaceshipUnit.name, amount: 3 }
  ])
  const response = await testServer.server.inject({
    method: 'GET',
    url: '/player',
    headers: { authorization: getTestAuthHeader() }
  })
  expect(response.statusCode).toBe(200)
  expect(response.json().player.units).toMatchObject([
    {
      planet: {
        coordinates: validExploreData.toPlanetCoordinates,
        resources: 0,
        unitBuild: { spaceships: { queue: [] } }
      },
      units: [{ amount: 3, unit: { name: testRaceSpaceshipUnit.name } }]
    }
  ])
})
