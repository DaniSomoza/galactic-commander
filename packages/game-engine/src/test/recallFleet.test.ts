import gameEngine from '../application/engine/game-engine'
import processTasks from '../application/engine/processTasks'
import { createTask } from '../application/tasks/taskFactory'
import getRecallDuration from '../domain/fleets/getRecallDuration'
import { FleetTypes } from '../domain/types/IFleet'
import { RECALL_FLEET_TASK_TYPE } from '../domain/types/ITask'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import Fleet, { IFleetDocument } from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  FleetTestContext,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import { testRaceProbeUnit, testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const tasks = getTaskModel()
const DURATION = 100_000
const CARGO = 100
const ships = { unitName: testRaceSpaceshipUnit.name, amount: 2 }
const troops = { unitName: testRaceTroopUnit.name, amount: 5 }
const probe = { unitName: testRaceProbeUnit.name, amount: 1 }

// A real departure, with a known duration.
async function launch(fleetType: FleetTypes = 'DEPLOY_FLEET_TYPE', isLocal = false) {
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet, state } = context
  const isExploring = fleetType === 'EXPLORE_FLEET_TYPE'
  const playerId = String(player._id)

  await Planet.updateOne(
    { _id: fromPlanet._id },
    { resources: 10_000, exploredBy: [playerId], resourceQuality: 0 }
  )
  await Planet.updateOne({ _id: toPlanet._id }, { exploredBy: isExploring ? [] : [playerId] })
  await addUnitsToPlanet(player, fromPlanet, [ships, troops, probe])

  const start = await createStartFleetTestTask(
    { ...context, toPlanet: isLocal ? fromPlanet : toPlanet },
    isExploring ? [probe] : [ships, troops],
    fleetType,
    isExploring ? 0 : CARGO,
    undefined,
    fleetType === 'TRANSPORT_FLEET_TYPE' ? CARGO : undefined
  )
  await processTestTasks([start], state)
  expect((await tasks.findById(start._id))!.errorCode).toBeNull()

  const finish = await tasks.findOne({ parentTaskId: String(start._id) }).orFail()
  const startedAt = state.lastProcessedTime
  if (!isLocal) {
    const arriveAt = startedAt + DURATION
    await tasks.updateOne({ _id: finish._id }, { executeTaskAt: arriveAt })
    await Fleet.updateOne({ taskId: String(finish._id) }, { arriveAt, duration: DURATION })
  }
  const fleet = (await Fleet.findOne({ taskId: String(finish._id) }))!
  return { ...context, playerId, startedAt, finish, fleet }
}

function recallTask(fleet: IFleetDocument, playerId = fleet.playerId) {
  return createTask({
    type: RECALL_FLEET_TASK_TYPE,
    data: { playerId, fleetId: String(fleet._id), finishTaskId: fleet.taskId! }
  })
}

async function recall(
  fleet: IFleetDocument,
  second: number,
  { playerId = fleet.playerId, receivedAt = second } = {}
) {
  const order = await tasks.create({
    ...recallTask(fleet, playerId),
    createdAt: new Date(receivedAt)
  })
  await processTasks([order] as ITaskDocument[], { lastProcessedTime: second })
  return (await tasks.findById(order._id))!
}

async function processSecond(second: number) {
  const due = await tasks.find({ status: 'PENDING', executeTaskAt: { $lte: second } })
  await processTasks(due as ITaskDocument[], { lastProcessedTime: second })
}

const findReturn = () => Fleet.findOne({ isRecalled: true, isFinished: false })
const amounts = (units: { amount: number }[]) => units.map(({ amount }) => amount).sort()

afterEach(() => jest.restoreAllMocks())

describe('duration of the return', () => {
  it.each([
    ['right after the departure', 0, 1_000],
    ['after one second', 1_000, 1_000],
    ['halfway', 50_000, 50_000],
    ['one second before the arrival', 99_000, 99_000]
  ])('lasts as long as the time travelled: %s', async (_, elapsed, expected) => {
    expect(getRecallDuration(5_000, 5_000 + elapsed)).toBe(expected)

    const { startedAt, fleet, finish, fromPlanet, toPlanet } = await launch()
    const second = startedAt + elapsed
    const order = await recall(fleet, second)
    expect(order.status).toBe('PROCESSED')

    const returning = (await findReturn())!
    expect(returning).toMatchObject({
      isReturning: true,
      startedAt: second,
      duration: expected,
      arriveAt: second + expected,
      resources: CARGO
    })
    expect(String(returning.fromPlanet)).toBe(String(toPlanet._id))
    expect(String(returning.toPlanet)).toBe(String(fromPlanet._id))
    expect(amounts(returning.units)).toEqual(amounts(fleet.units))

    expect((await Fleet.findById(fleet._id))!.isFinished).toBe(true)
    expect((await tasks.findById(finish._id))!.status).toBe('CANCELLED')
    expect((await tasks.findById(returning.taskId))!).toMatchObject({
      status: 'PENDING',
      executeTaskAt: second + expected,
      parentTaskId: String(order._id)
    })
  })
})

it.each([
  'EXPLORE_FLEET_TYPE',
  'DEPLOY_FLEET_TYPE',
  'TRANSPORT_FLEET_TYPE',
  'ATTACK_FLEET_TYPE',
  'COLONIZE_FLEET_TYPE',
  'CONQUEST_FLEET_TYPE'
] as const)('%s comes home complete without doing its mission', async (fleetType) => {
  const { startedAt, fleet, playerId, fromPlanet, toPlanet } = await launch(fleetType)
  const target = (await Planet.findById(toPlanet._id).lean())!
  const messages = await Message.countDocuments()

  await recall(fleet, startedAt + 20_000)
  // it keeps its slot during the return
  expect(await fleetRepository.countActive(playerId)).toBe(1)
  await processSecond(startedAt + 40_000)
  expect(await fleetRepository.countActive(playerId)).toBe(0)

  const surface = (await Surface.findOne({ player: playerId, planet: fromPlanet._id }))!
  expect(amounts(surface.units)).toEqual([1, 2, 5])
  expect((await Planet.findById(fromPlanet._id))!.resources).toBeGreaterThanOrEqual(10_000)

  // nothing happens at the target, not even at the original arrival time
  await processSecond(startedAt + DURATION)
  expect(await Planet.findById(toPlanet._id).lean()).toEqual(target)
  expect(await Fleet.countDocuments({ isFinished: false })).toBe(0)
  expect(await Message.countDocuments()).toBe(messages)
})

describe('rejected recalls', () => {
  async function expectRejected(order: ITaskDocument, fleetId: unknown) {
    expect(order).toMatchObject({ status: 'ERROR', errorCode: 'FLEET_NOT_RECALLABLE' })
    expect(await tasks.countDocuments({ parentTaskId: String(order._id) })).toBe(0)
    return (await Fleet.findById(fleetId))!
  }

  it('rejects a repeated order and a return', async () => {
    const { startedAt, fleet } = await launch()
    await recall(fleet, startedAt + 10_000)
    await expectRejected(await recall(fleet, startedAt + 10_000), fleet._id)

    const returning = (await findReturn())!
    const order = await recall(returning, startedAt + 12_000)
    expect((await expectRejected(order, returning._id)).isFinished).toBe(false)
    expect((await findReturn())!.arriveAt).toBe(startedAt + 20_000)
  })

  it('rejects the fleet of another player', async () => {
    const { startedAt, fleet, toPlanet } = await launch()
    const order = await recall(fleet, startedAt + 1_000, { playerId: String(toPlanet._id) })
    expect((await expectRejected(order, fleet._id)).isFinished).toBe(false)
  })

  it('rejects a local mission', async () => {
    const { startedAt, fleet } = await launch('TRANSPORT_FLEET_TYPE', true)
    const order = await recall(fleet, startedAt)
    expect((await expectRejected(order, fleet._id)).isFinished).toBe(false)
  })

  it('rejects a fleet parked in orbit', async () => {
    const { startedAt, fleet } = await launch()
    await processSecond(startedAt + DURATION)
    const order = await recall(fleet, startedAt + DURATION, { receivedAt: startedAt })
    expect((await expectRejected(order, fleet._id)).isStationed).toBe(true)
  })

  it.each(['PROCESSED', 'CANCELLED', 'ERROR'])(
    'changes nothing when the finish task is already %s',
    async (status) => {
      const { startedAt, fleet, finish } = await launch()
      await tasks.updateOne({ _id: finish._id }, { status })
      const order = await recall(fleet, startedAt + 1_000)
      expect((await expectRejected(order, fleet._id)).isFinished).toBe(false)
      expect((await tasks.findById(finish._id))!.status).toBe(status)
    }
  )
})

describe('arrival and recall', () => {
  it('completes the arrival when both run in the same second', async () => {
    const { startedAt, fleet, finish } = await launch()
    const arriveAt = startedAt + DURATION
    const order = await tasks.create({ ...recallTask(fleet), createdAt: new Date(startedAt) })
    await processTasks([order, finish] as ITaskDocument[], { lastProcessedTime: arriveAt })
    expect((await tasks.findById(finish._id))!.status).toBe('PROCESSED')
    expect((await tasks.findById(order._id))!.status).toBe('ERROR')
    expect((await Fleet.findById(fleet._id))!.isStationed).toBe(true)
  })

  // The order runs at the last completed second, before the arrival, but its time decides.
  it.each([
    ['accepts an order received just before', DURATION - 1, 'PROCESSED', 'CANCELLED'],
    ['rejects an order received at', DURATION, 'ERROR', 'PROCESSED'],
    ['rejects an order received after', DURATION + 5_000, 'ERROR', 'PROCESSED']
  ])('%s the arrival time with a late engine', async (_, receivedAfter, recalled, arrived) => {
    const { startedAt, fleet, finish } = await launch()
    await EngineState.updateOne({}, { lastProcessedTime: startedAt + DURATION - 1_000 })
    const order = await tasks.create({
      ...recallTask(fleet),
      createdAt: new Date(startedAt + receivedAfter)
    })
    jest.spyOn(Date, 'now').mockReturnValue(startedAt + DURATION + 10_000)
    await gameEngine()
    expect((await tasks.findById(order._id))!.status).toBe(recalled)
    expect((await tasks.findById(finish._id))!.status).toBe(arrived)
  })
})

it('stays in orbit when the origin was lost during the flight', async () => {
  const { startedAt, fleet, playerId, fromPlanet } = await launch()
  await Player.updateOne({ _id: playerId }, { $pull: { 'planets.colonies': fromPlanet._id } })
  await Planet.updateOne({ _id: fromPlanet._id }, { ownerId: null })
  await recall(fleet, startedAt + 10_000)
  await processSecond(startedAt + 20_000)
  const orbit = (await findReturn())!
  expect(orbit).toMatchObject({ isStationed: true, isReturning: false, resources: CARGO })
  expect(String(orbit.toPlanet)).toBe(String(fromPlanet._id))
})

it('keeps a probe in orbit when the origin was lost, without exploring it or leaving again', async () => {
  const { startedAt, fleet, fromPlanet } = await launch('EXPLORE_FLEET_TYPE')
  await Planet.updateOne({ _id: fromPlanet._id }, { ownerId: null })
  await recall(fleet, startedAt + 10_000)
  await processSecond(startedAt + 20_000)
  const active = await Fleet.find({ isFinished: false })
  expect(active).toHaveLength(1)
  expect(active[0]).toMatchObject({ isStationed: true, toPlanet: fromPlanet._id })
  expect(await Message.countDocuments()).toBe(0)
})

it('goes back to the orbit from which it left, and that fleet can be recalled again', async () => {
  const { startedAt, fleet, player, fromPlanet, toPlanet, state } = await launch()
  await processSecond(startedAt + DURATION)

  // the whole orbit departs, so the same fleet document flies again
  async function departFromOrbit(second: number) {
    const start = await createStartFleetTestTask(
      { state, player, fromPlanet: toPlanet, toPlanet: fromPlanet } as FleetTestContext,
      [ships, troops],
      'ATTACK_FLEET_TYPE'
    )
    await processTestTasks([start], { lastProcessedTime: second })
    expect((await tasks.findById(start._id))!.errorCode).toBeNull()
    return (await Fleet.findOne({ isFinished: false, isStationed: false }))!
  }
  const first = await departFromOrbit(startedAt + DURATION)
  expect(first._id).toEqual(fleet._id)
  await recall(first, startedAt + DURATION)
  await processSecond(startedAt + DURATION + 1_000)

  const [orbit] = await fleetRepository.findOrbit(String(toPlanet._id))
  expect(orbit).toMatchObject({ isStationed: true, resources: CARGO })
  expect(amounts(orbit.units)).toEqual([2, 5])

  // a new departure is not marked as recalled, so the planet that it leaves can see it
  const second = await departFromOrbit(startedAt + DURATION + 1_000)
  expect(second._id).toEqual(orbit._id)
  expect(second.isRecalled).toBe(false)
  // an order for the previous flight does not stop the new one
  const stale = await tasks.create(recallTask(first))
  await processTasks([stale] as ITaskDocument[], {
    lastProcessedTime: startedAt + DURATION + 1_000
  })
  expect((await tasks.findById(stale._id))!.status).toBe('ERROR')
})

it('hides the return from the target but not from the origin', async () => {
  const { startedAt, fleet, fromPlanet, toPlanet } = await launch('ATTACK_FLEET_TYPE')
  const seenFrom = async (planetId: unknown) =>
    (await fleetRepository.findFlightsOfOthers([String(planetId)], 'viewer')).length
  expect(await seenFrom(toPlanet._id)).toBe(1)
  await recall(fleet, startedAt + 10_000)
  expect(await seenFrom(toPlanet._id)).toBe(0)
  expect(await seenFrom(fromPlanet._id)).toBe(1)
})

it('rolls everything back when the return cannot be saved', async () => {
  const { startedAt, fleet, finish } = await launch()
  const order = await tasks.create({ ...recallTask(fleet), createdAt: new Date(startedAt) })
  const save = Fleet.prototype.save
  jest.spyOn(Fleet.prototype, 'save').mockImplementation(async function (
    this: IFleetDocument,
    ...options
  ) {
    if (this.isRecalled) {
      throw new Error('database unavailable')
    }
    return save.apply(this, options)
  })
  await expect(
    processTasks([order] as ITaskDocument[], { lastProcessedTime: startedAt + 10_000 })
  ).rejects.toThrow('database unavailable')
  jest.restoreAllMocks()

  expect((await tasks.findById(order._id))!.status).toBe('PENDING')
  expect((await tasks.findById(finish._id))!.status).toBe('PENDING')
  expect((await Fleet.findById(fleet._id))!.isFinished).toBe(false)
  expect(await Fleet.countDocuments({ isFinished: false })).toBe(1)
})
