import gameEngine from '../application/engine/game-engine'
import processTasks from '../application/engine/processTasks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'
import createStartResearchTask from '../application/tasks/factories/createStartResearchTask'
import { createTask } from '../application/tasks/taskFactory'
import calculateCancelRefund from '../domain/resources/calculateCancelRefund'
import {
  CANCEL_BUILD_UNITS_TASK_TYPE,
  CANCEL_RESEARCH_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE
} from '../domain/types/ITask'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import PointModel from '../infrastructure/mongodb/models/PointModel'
import ResearchModel from '../infrastructure/mongodb/models/ResearchModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import { getFleetTestContext } from './helpers/fleetTestHelpers'
import { testRaceProbeUnit } from './mocks/unitMocks'

const tasks = getTaskModel()
const STOCK = 1_000_000
const COST = 1_000
const DURATION = 100_000

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

async function setup() {
  const context = await getFleetTestContext()
  const { player, fromPlanet, state } = context
  // without production the stock only changes with costs and refunds
  await PlanetModel.updateOne(
    { _id: fromPlanet._id },
    { resources: STOCK, resourceQuality: 0, lastResourceProductionTime: state.lastProcessedTime }
  )
  return { ...context, start: state.lastProcessedTime, playerId: String(player._id) }
}

// The orders are received in the second in which they run, unless the test says otherwise.
async function run(documents: object[], second: number, receivedAt = second) {
  const created = []
  for (const document of documents) {
    created.push(await tasks.create({ createdAt: new Date(receivedAt), ...document }))
  }
  await processTasks(created, { lastProcessedTime: second })
  return created
}
const stock = async (id: unknown) => (await PlanetModel.findById(id))!.resources
const reload = (task: { _id: unknown }) => tasks.findById(task._id)

async function startResearch(queue: string[] = []) {
  const context = await setup()
  const [research, other] = context.player.race.researches
  await ResearchModel.updateMany({}, { resourceCost: COST, initialTime: DURATION })
  await run([createStartResearchTask(context.playerId, String(research._id))], context.start)
  await PlayerModel.updateOne({ _id: context.playerId }, { 'researches.queue': queue })
  const finish = (await tasks.findOne({ type: FINISH_RESEARCH_TASK_TYPE }))!
  const cancel = (finishTaskId = String(finish._id), playerId = context.playerId) =>
    createTask({ type: CANCEL_RESEARCH_TASK_TYPE, data: { playerId, finishTaskId } })
  return { ...context, research, other, finish, cancel }
}

async function startBuild(amount = 1, unitUpdate = {}) {
  const context = await setup()
  const planetId = String(context.fromPlanet._id)
  await UnitModel.updateOne(
    { name: testRaceProbeUnit.name },
    { resourceCost: COST, buildBaseTime: DURATION, ...unitUpdate }
  )
  const unit = (await UnitModel.findOne({ name: testRaceProbeUnit.name }))!
  const order = createStartBuildUnitsTask(context.playerId, planetId, String(unit._id), amount)
  await run([order], context.start)
  const finish = (await tasks.findOne({ type: FINISH_BUILD_UNITS_TASK_TYPE }))!
  const cancel = (finishTaskId = String(finish._id)) =>
    createTask({
      type: CANCEL_BUILD_UNITS_TASK_TYPE,
      data: { playerId: context.playerId, planetId, finishTaskId }
    })
  return { ...context, planetId, unit, order, finish, cancel }
}

it('refunds 90% of the cost in proportion to the remaining time', () => {
  const refund = (remainingTime: number, resourceCost = COST, duration = DURATION) =>
    calculateCancelRefund({ resourceCost, duration, remainingTime })
  expect(refund(DURATION)).toBe(900)
  expect(refund(DURATION / 2)).toBe(450)
  expect(refund(1_000)).toBe(9)
  expect(refund(0)).toBe(0)
  // never more than 90%, never negative and always whole resources
  expect(refund(DURATION * 2)).toBe(900)
  expect(refund(-1_000)).toBe(0)
  expect(refund(50_000, 33)).toBe(14)
  // the work ends on a whole second
  expect(refund(1_000, COST, 1_900)).toBe(900)
  expect(refund(0, COST, 500)).toBe(0)
})

describe('cancel research', () => {
  it('returns the refund to the principal planet and never finishes the research', async () => {
    const { start, fromPlanet, playerId, finish, cancel } = await startResearch()
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST)

    const [order] = await run([cancel()], start + DURATION / 2)

    expect((await reload(order))!.status).toBe('PROCESSED')
    expect((await reload(order))!.result).toEqual({ refund: 450, level: 1 })
    expect((await reload(finish))!.status).toBe('CANCELLED')
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST + 450)
    const { researches } = (await PlayerModel.findById(playerId))!
    expect(researches.activeResearch).toBeUndefined()
    expect(researches.researched).toHaveLength(0)
    expect(await PointModel.countDocuments({ taskId: String(finish._id) })).toBe(0)
  })

  it('refunds a repeated order only once', async () => {
    const { start, fromPlanet, cancel } = await startResearch()
    const [, repeated] = await run([cancel(), cancel()], start)
    expect((await reload(repeated))!.errorCode).toBe('INVALID_ACTIVE_RESEARCH')
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST + 900)
  })

  it('starts the queue in the same second and a stale order does not cancel it', async () => {
    const context = await setup()
    const next = context.player.race.researches[1]
    const { start, playerId, fromPlanet, cancel } = await startResearch([next.name])

    const [, stale] = await run([cancel(), cancel()], start)

    const { researches } = (await PlayerModel.findById(playerId).populate(
      'researches.activeResearch.research'
    ))!
    expect(researches.activeResearch!.research.name).toBe(next.name)
    expect(researches.queue).toEqual([])
    expect((await reload(stale))!.errorCode).toBe('INVALID_ACTIVE_RESEARCH')
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST + 900 - COST)

    const [late] = await run([cancel()], start + 1_000)
    expect((await reload(late))!.errorCode).toBe('INVALID_ACTIVE_RESEARCH')
  })

  it('can pay the next research with the refund', async () => {
    const context = await setup()
    const next = context.player.race.researches[1]
    const { start, playerId, fromPlanet, cancel } = await startResearch([next.name])
    await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 100 })
    await run([cancel()], start)
    expect((await PlayerModel.findById(playerId))!.researches.activeResearch).toBeTruthy()
    expect(await stock(fromPlanet._id)).toBe(0)
  })

  it('gives priority to the research that finishes in the same second', async () => {
    const { start, fromPlanet, playerId, finish, cancel } = await startResearch()
    const order = await tasks.create({ ...cancel(), createdAt: new Date(start) })
    await processTasks([order, (await reload(finish))!], { lastProcessedTime: start + DURATION })
    expect((await reload(finish))!.status).toBe('PROCESSED')
    expect((await reload(order))!.errorCode).toBe('INVALID_ACTIVE_RESEARCH')
    expect((await PlayerModel.findById(playerId))!.researches.researched[0].level).toBe(1)
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST)
  })

  it('rolls everything back when it fails', async () => {
    const { start, fromPlanet, playerId, finish, cancel } = await startResearch()
    jest
      .spyOn(taskRepository, 'updatePendingTaskStatus')
      .mockRejectedValueOnce(new Error('unavailable'))
    await expect(run([cancel()], start)).rejects.toThrow('unavailable')
    expect((await reload(finish))!.status).toBe('PENDING')
    expect(await stock(fromPlanet._id)).toBe(STOCK - COST)
    expect((await PlayerModel.findById(playerId))!.researches.activeResearch).toBeTruthy()
  })
})

describe('cancel builds', () => {
  it('returns the refund to its planet without units, points or another active line', async () => {
    const { start, planetId, finish, cancel } = await startBuild(2)
    expect(await stock(planetId)).toBe(STOCK - 2 * COST)

    const [order, repeated] = await run([cancel(), cancel()], start + DURATION)

    expect((await reload(order))!.status).toBe('PROCESSED')
    expect((await reload(repeated))!.errorCode).toBe('INVALID_ACTIVE_BUILD')
    expect((await reload(finish))!.status).toBe('CANCELLED')
    expect(await stock(planetId)).toBe(STOCK - 2 * COST + 900)
    const planet = (await PlanetModel.findById(planetId))!
    expect(planet.unitBuild.spaceships.activeBuild).toBeUndefined()
    expect(await PlayerUnitsModel.countDocuments()).toBe(0)
    expect(await PointModel.countDocuments({ taskId: String(finish._id) })).toBe(0)
  })

  it('starts the next units of the same line', async () => {
    const { start, planetId, unit, cancel } = await startBuild()
    await PlanetModel.updateOne(
      { _id: planetId },
      { 'unitBuild.spaceships.queue': [{ unitName: unit.name, amount: 3 }] }
    )
    await run([cancel()], start)
    const { activeBuild, queue } = (await PlanetModel.findById(planetId))!.unitBuild.spaceships
    expect(activeBuild!.amount).toBe(3)
    expect(queue).toHaveLength(0)
    expect(await stock(planetId)).toBe(STOCK - COST + 900 - 3 * COST)
  })

  it('allows building a cancelled hero again', async () => {
    const { start, planetId, order, cancel } = await startBuild(1, { isHero: true })
    const [duplicate] = await run([order], start)
    expect((await reload(duplicate))!.status).toBe('ERROR')
    const [, again] = await run([cancel(), order], start)
    expect((await reload(again))!.status).toBe('PROCESSED')
    expect((await PlanetModel.findById(planetId))!.unitBuild.spaceships.activeBuild).toBeTruthy()
  })

  it('gives priority to the build that finishes in the same second', async () => {
    const { start, planetId, finish, cancel } = await startBuild()
    const order = await tasks.create({ ...cancel(), createdAt: new Date(start) })
    await processTasks([order, (await reload(finish))!], { lastProcessedTime: start + DURATION })
    expect((await reload(order))!.errorCode).toBe('INVALID_ACTIVE_BUILD')
    expect((await PlayerUnitsModel.findOne())!.units[0].amount).toBe(1)
    expect(await stock(planetId)).toBe(STOCK - COST)
  })

  it('rejects the order when the planet has another owner', async () => {
    const { start, planetId, toPlanet, cancel } = await startBuild()
    await PlanetModel.updateOne({ _id: planetId }, { ownerId: String(toPlanet._id) })
    const [order] = await run([cancel()], start)
    expect((await reload(order))!.errorCode).toBe('INVALID_PLANET_OWNER')
    expect(await stock(planetId)).toBe(STOCK - COST)
  })
})

// Only Date is controlled: the database driver needs the real timers.
function setClock(now: number) {
  jest.useFakeTimers({
    now,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout'
    ]
  })
}

describe.each([
  { work: 'research', startWork: () => startResearch(), errorCode: 'INVALID_ACTIVE_RESEARCH' },
  { work: 'build', startWork: () => startBuild(), errorCode: 'INVALID_ACTIVE_BUILD' }
])('moment in which the cancellation of a $work is received', ({ startWork, errorCode }) => {
  // The engine has completed every second up to the checkpoint. The order arrives afterwards and
  // a later cycle takes it, as in production.
  async function cancelThroughEngine(
    receivedAfter: number,
    { checkpointAfter = DURATION - 1_000, cycleAfter = DURATION } = {}
  ) {
    const context = await startWork()
    const { start, fromPlanet, finish, cancel } = context
    await EngineState.updateOne({}, { lastProcessedTime: start + checkpointAfter })

    setClock(start + receivedAfter)
    const order = await taskRepository.saveTask(createTask(cancel()))
    setClock(start + cycleAfter)
    await gameEngine()

    return {
      order: (await reload(order))!,
      finish: (await reload(finish))!,
      stock: await stock(fromPlanet._id)
    }
  }

  it('accepts it until the last instant before the work is due', async () => {
    const { order, finish, stock } = await cancelThroughEngine(DURATION - 1)
    expect(order.status).toBe('PROCESSED')
    expect(finish.status).toBe('CANCELLED')
    expect(stock).toBe(STOCK - COST + 9)
  })

  it.each([
    ['at the due second', DURATION, DURATION],
    ['within the due second', DURATION + 200, DURATION + 200],
    ['later, with a delayed engine', DURATION + 5_000, DURATION + 10_000]
  ])('rejects it %s and completes the work', async (_, receivedAfter, cycleAfter) => {
    const { order, finish, stock } = await cancelThroughEngine(receivedAfter, { cycleAfter })
    expect(order).toMatchObject({ status: 'ERROR', errorCode })
    expect(finish.status).toBe('PROCESSED')
    expect(stock).toBe(STOCK - COST)
  })

  it('accepts an order received in time that runs after the work was due', async () => {
    const { order, finish, stock } = await cancelThroughEngine(DURATION - 5_000, {
      checkpointAfter: DURATION / 2,
      cycleAfter: DURATION * 2
    })
    expect(order.status).toBe('PROCESSED')
    expect(finish.status).toBe('CANCELLED')
    // calculated at the simulation time, as every other effect of the order
    expect(stock).toBe(STOCK - COST + 450)
  })
})

async function activeWork(playerId: string, planetId: unknown) {
  const { researches } = (await PlayerModel.findById(playerId).lean())!
  const { resources, unitBuild } = (await PlanetModel.findById(planetId).lean())!
  return { researches, resources, unitBuild }
}

describe.each([
  {
    work: 'research',
    startWork: async () => {
      const { player } = await setup()
      return startResearch([player.race.researches[1].name])
    },
    errorCode: 'INVALID_ACTIVE_RESEARCH'
  },
  {
    work: 'build',
    startWork: async () => {
      const context = await startBuild()
      await PlanetModel.updateOne(
        { _id: context.planetId },
        { 'unitBuild.spaceships.queue': [{ unitName: context.unit.name, amount: 3 }] }
      )
      return context
    },
    errorCode: 'INVALID_ACTIVE_BUILD'
  }
])('rejected cancellation of a $work', ({ startWork, errorCode }) => {
  it('changes nothing when it is received too late', async () => {
    const { start, playerId, fromPlanet, finish, cancel } = await startWork()
    const before = await activeWork(playerId, fromPlanet._id)
    const [order] = await run([cancel()], start + DURATION - 1_000, start + DURATION)
    expect(await reload(order)).toMatchObject({ status: 'ERROR', errorCode })
    expect(await activeWork(playerId, fromPlanet._id)).toEqual(before)
    expect((await reload(finish))!.status).toBe('PENDING')
    expect(await tasks.countDocuments({ parentTaskId: String(order._id) })).toBe(0)
  })

  it.each(['PROCESSED', 'CANCELLED', 'ERROR'])(
    'changes nothing when the finish task is already %s',
    async (status) => {
      const { start, playerId, fromPlanet, finish, cancel } = await startWork()
      await tasks.updateOne({ _id: finish._id }, { status })
      const before = await activeWork(playerId, fromPlanet._id)
      const [order] = await run([cancel()], start)
      expect(await reload(order)).toMatchObject({ status: 'ERROR', errorCode })
      expect(await activeWork(playerId, fromPlanet._id)).toEqual(before)
      expect((await reload(finish))!.status).toBe(status)
      expect(await tasks.countDocuments({ parentTaskId: String(order._id) })).toBe(0)
    }
  )
})
