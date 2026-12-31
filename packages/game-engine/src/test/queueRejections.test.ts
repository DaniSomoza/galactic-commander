import mongoose, { mongo } from 'mongoose'

import gameEngine from '../application/engine/game-engine'
import * as continueQueue from '../application/tasks/continueQueue'
import { createTask } from '../application/tasks/taskFactory'
import PIRATE_COMPUTING_RESEARCH from '../assets/researches/pirates/pirate-computing-research'
import PIRATE_FLEET_ATTACK_RESEARCH from '../assets/researches/pirates/pirate-fleet-attack-research'
import PIRATE_RESEARCH_RESEARCH from '../assets/researches/pirates/pirate-research-research'
import * as planResearch from '../domain/research/planResearch'
import { BuildUnitsQueueType, UnitTypes } from '../domain/types/IUnit'
import { TaskType } from '../domain/types/ITask'
import { buildUnitsType } from '../domain/units/buildQueues'
import { logger } from '../infrastructure/logging/engineLogger'
import { startMetrics } from '../infrastructure/metrics/engineMetrics'
import { closeSecondsBefore, saveEngineStats } from '../infrastructure/metrics/engineStats'
import EngineHourModel from '../infrastructure/mongodb/models/EngineHourModel'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../infrastructure/mongodb/models/PlanetModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import engineRepository from '../infrastructure/mongodb/repositories/engineRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import { addUnitsToPlanet, FleetTestContext, getFleetTestContext } from './helpers/fleetTestHelpers'
import {
  testInvisibleUnit,
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'

// before the real time, which the lock also uses
const SECOND = 490_000 * 3_600_000
const TaskModel = getTaskModel<TaskType>()

const EXPENSIVE = PIRATE_FLEET_ATTACK_RESEARCH.name // 200
const CHEAP = PIRATE_COMPUTING_RESEARCH.name // 100
const CRUISER = testRaceSpaceshipUnit.name // 1,000 resources and 50 of energy
const PROBE = testRaceProbeUnit.name // 100 resources and 25 of energy
const CANNON = testRaceDefenseUnit.name // 500
const CADET = testRaceTroopUnit.name // 25, with requirements
const HERO = testInvisibleUnit.name

let context: FleetTestContext

beforeEach(async () => {
  jest.spyOn(Date, 'now').mockReturnValue(SECOND)
  await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: SECOND - 1_000 })
  context = await getFleetTestContext()
  await setResources(0)
})
afterEach(() => {
  jest.restoreAllMocks()
})

const playerId = () => String(context.player._id)
const getPlayer = async () => (await PlayerModel.findById(playerId()))!
const getPlanet = async (planet = context.fromPlanet) => (await PlanetModel.findById(planet._id))!
const findResearch = (name: string) =>
  context.player.race.researches.find((research) => research.name === name)!

function setResources(resources: number, planet = context.fromPlanet) {
  return PlanetModel.updateOne(
    { _id: planet._id },
    { resources, lastResourceProductionTime: SECOND }
  )
}

function saveTask(task: ReturnType<typeof createTask>) {
  return TaskModel.create(task)
}

function setLevels(levels: Record<string, number>) {
  const researched = Object.entries(levels).map(([name, level]) => ({
    research: findResearch(name)._id,
    level
  }))
  return PlayerModel.updateOne({ _id: playerId() }, { 'researches.researched': researched })
}

// The active research ends in this second, and the queue continues.
async function finishResearch(queue: string[], name = PIRATE_RESEARCH_RESEARCH.name) {
  const research = findResearch(name)
  const task = await saveTask(
    createTask({
      type: 'FINISH_RESEARCH_TASK',
      data: {
        playerId: playerId(),
        researchId: String(research._id),
        researchDuration: 1_000,
        researchResourceCost: 200
      },
      executeTaskAt: SECOND
    })
  )
  const activeResearch = {
    research: research._id,
    level: 1,
    executeTaskAt: SECOND,
    taskId: String(task._id)
  }
  await PlayerModel.updateOne(
    { _id: playerId() },
    { 'researches.queue': queue, 'researches.activeResearch': activeResearch }
  )
  return task
}

const ACTIVE_UNITS: Record<UnitTypes, string> = { TROOP: CADET, SPACESHIP: PROBE, DEFENSE: CANNON }

// The active build of the line ends in this second (or later), and its queue continues.
async function finishBuild(
  type: UnitTypes,
  queue: [string, number][],
  { planet = context.fromPlanet, executeTaskAt = SECOND } = {}
) {
  const unit = (await UnitModel.findOne({ name: ACTIVE_UNITS[type] }))!
  const build = {
    unitId: String(unit._id),
    unitType: type,
    amount: 1,
    energy: unit.energyCost,
    resourceCost: 100
  }
  const task = await saveTask(
    createTask({
      type: 'FINISH_BUILD_UNITS_TASK',
      data: {
        playerId: playerId(),
        planetId: String(planet._id),
        build: { ...build, duration: 100_000 }
      },
      executeTaskAt
    })
  )
  await PlanetModel.updateOne(
    { _id: planet._id },
    {
      [`unitBuild.${buildUnitsType[type]}`]: {
        activeBuild: { ...build, unitName: unit.name, executeTaskAt, taskId: String(task._id) },
        queue: queue.map(([unitName, amount]) => ({ unitName, amount }))
      }
    }
  )
  return task
}

async function addColony() {
  await PlanetModel.updateOne({ _id: context.toPlanet._id }, { ownerId: playerId() })
  await PlayerModel.updateOne(
    { _id: playerId() },
    { $addToSet: { 'planets.colonies': context.toPlanet._id } }
  )
  return context.toPlanet
}

// The starts of the queues in the order of the task log, like ['PIRATE_..._NAME', 'ERROR_CODE'].
async function getStarts(planet?: IPlanetDocument) {
  const units = await UnitModel.find()
  const tasks = await TaskModel.find({
    type: { $in: ['START_RESEARCH_TASK', 'START_BUILD_UNITS_TASK_TYPE'] }
  }).sort({ _id: 1 })
  return tasks
    .filter(({ data }) => !planet || ('planetId' in data && data.planetId === String(planet._id)))
    .map((task) => {
      const { data, status, errorCode } = task
      const names = [...context.player.race.researches, ...units]
      const id =
        'researchId' in data ? data.researchId : 'build' in data ? data.build.unitId : undefined
      return [names.find((item) => String(item._id) === id)?.name, errorCode ?? status]
    })
}

const unitQueue = (queue: BuildUnitsQueueType[]) =>
  queue.map(({ unitName, amount }) => [unitName, amount])

describe('the research queue', () => {
  it('rejects the researches without resources and starts the first one that is valid', async () => {
    await setResources(150)
    const finish = await finishResearch([EXPENSIVE, EXPENSIVE, EXPENSIVE, CHEAP, EXPENSIVE])

    await gameEngine()

    expect(await getStarts()).toEqual([
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [CHEAP, 'PROCESSED']
    ])
    const player = await getPlayer()
    expect(player.researches.queue).toEqual([EXPENSIVE])
    expect((await getPlanet()).resources).toBe(50)

    // only one research is active, with its own finish task
    const pending = await TaskModel.find({ status: 'PENDING' })
    expect(pending).toHaveLength(1)
    expect(pending[0].type).toBe('FINISH_RESEARCH_TASK')
    expect(player.researches.activeResearch!.taskId).toBe(String(pending[0]._id))

    // every attempt has its own complete record, linked to the previous one
    const starts = await TaskModel.find({ type: 'START_RESEARCH_TASK' }).sort({ _id: 1 })
    let parentTaskId = String(finish._id)
    for (const start of starts.slice(0, 3)) {
      expect(start).toMatchObject({
        parentTaskId,
        correlationId: finish.correlationId,
        playerId: playerId(),
        data: { playerId: playerId(), researchId: String(findResearch(EXPENSIVE)._id) },
        fromQueue: true,
        isCancellable: false,
        executeTaskAt: SECOND,
        processedAt: SECOND,
        processingDuration: 0,
        errorDetails: 'no resources available'
      })
      expect(start.history.map(({ taskStatus }) => taskStatus)).toEqual(['PENDING', 'ERROR'])
      parentTaskId = String(start._id)
    }
    expect(starts[3].parentTaskId).toBe(parentTaskId)
  })

  it.each([
    ['is empty', [], [], []],
    ['has a valid research first', [CHEAP, CHEAP], [[CHEAP, 'PROCESSED']], [CHEAP]],
    [
      'has no valid research',
      [EXPENSIVE, EXPENSIVE],
      [
        [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
        [EXPENSIVE, 'NO_RESOURCES_AVAILABLE']
      ],
      []
    ]
  ])('continues when it %s', async (_, queue, starts, waiting) => {
    await setResources(100) // exactly the cost of the cheap one
    await finishResearch(queue)

    await gameEngine()

    const player = await getPlayer()
    const isStarted = starts.some(([, status]) => status === 'PROCESSED')
    expect(await getStarts()).toEqual(starts)
    expect(player.researches.queue).toEqual(waiting)
    expect(!!player.researches.activeResearch).toBe(isStarted)
    expect((await getPlanet()).resources).toBe(isStarted ? 0 : 100)
  })

  it('uses the real level of a repeated research', async () => {
    // level 1 costs 100 and level 2 costs 250: the rejections do not raise the level
    await setResources(249)
    await setLevels({ [CHEAP]: 1 })
    await finishResearch([CHEAP, CHEAP, EXPENSIVE])

    await gameEngine()

    expect(await getStarts()).toEqual([
      [CHEAP, 'NO_RESOURCES_AVAILABLE'],
      [CHEAP, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'PROCESSED']
    ])
    expect((await getPlanet()).resources).toBe(49)
  })

  it('applies the bonus of the finished research to the next one', async () => {
    await setResources(100)
    await finishResearch([EXPENSIVE, EXPENSIVE, CHEAP])

    await gameEngine()

    // 20 seconds with +10% of speed
    expect((await getPlayer()).researches.activeResearch!.executeTaskAt).toBe(SECOND + 18_000)
  })

  it('does not take items when another research is active', async () => {
    await setResources(1_000)
    const finish = await finishResearch([EXPENSIVE, CHEAP])
    const { type, data } = {
      type: 'START_RESEARCH_TASK' as const,
      data: { playerId: playerId(), researchId: String(findResearch(CHEAP)._id) }
    }
    // the order of the player has an earlier id than the start of the queue
    await saveTask(createTask({ type, data, executeTaskAt: SECOND }))

    await gameEngine()

    const queued = await TaskModel.findOne({ parentTaskId: String(finish._id) })
    expect(queued!.errorCode).toBe('PLAYER_ALREADY_RESEARCHING')
    expect((await getPlayer()).researches.queue).toEqual([EXPENSIVE, CHEAP])
  })
})

describe('the build queues', () => {
  it('keeps every reason to continue, and starts the first valid ships', async () => {
    await UnitModel.updateOne({ name: HERO }, { isHero: true })
    await addUnitsToPlanet(context.player, context.toPlanet, [{ unitName: HERO, amount: 1 }])
    await setResources(500)
    await finishBuild('SPACESHIP', [
      [CRUISER, 1],
      [PROBE, 100], // over the energy of the player
      [HERO, 1],
      [PROBE, 2],
      [CRUISER, 3]
    ])

    await gameEngine()

    expect(await getStarts()).toEqual([
      [CRUISER, 'NO_RESOURCES_AVAILABLE'],
      [PROBE, 'INVALID_UNIT_AMOUNT'],
      [HERO, 'HERO_ALREADY_BUILD'],
      [PROBE, 'PROCESSED']
    ])
    const planet = await getPlanet()
    expect(planet.resources).toBe(300)
    expect(planet.unitBuild.spaceships.activeBuild).toMatchObject({ unitName: PROBE, amount: 2 })
    expect(unitQueue(planet.unitBuild.spaceships.queue)).toEqual([[CRUISER, 3]])
    const rejected = await TaskModel.findOne({ errorCode: 'INVALID_UNIT_AMOUNT' })
    expect(rejected).toMatchObject({
      playerId: playerId(),
      data: { planetId: String(planet._id), build: { amount: 100 } }
    })
  })

  it('checks the requirements and the population of the troops', async () => {
    const special = await UnitModel.create({
      ...testRaceTroopUnit,
      name: 'SPECIAL_TROOP',
      isSpecial: true,
      requirements: { researches: [] }
    })
    await PlanetModel.updateOne({ _id: context.fromPlanet._id }, { units: [special._id] })
    await setResources(1_000_000)
    await finishBuild('TROOP', [
      [CADET, 1],
      [CADET, 2],
      ['SPECIAL_TROOP', 10_000], // over the population of the player
      ['SPECIAL_TROOP', 1]
    ])

    await gameEngine()

    expect(await getStarts()).toEqual([
      [CADET, 'UNIT_NOT_AVAILABLE'],
      [CADET, 'UNIT_NOT_AVAILABLE'],
      ['SPECIAL_TROOP', 'INVALID_UNIT_AMOUNT'],
      ['SPECIAL_TROOP', 'PROCESSED']
    ])
  })

  it('continues when the duration of the defenses is not valid', async () => {
    await UnitModel.updateOne({ name: CANNON }, { buildBaseTime: Number.MAX_SAFE_INTEGER })
    await setResources(1_000_000)
    await finishBuild('DEFENSE', [
      [CANNON, 1],
      [CANNON, 2]
    ])

    await gameEngine()

    expect(await getStarts()).toEqual([
      [CANNON, 'INVALID_BUILD_DURATION'],
      [CANNON, 'INVALID_BUILD_DURATION']
    ])
    const { defenses } = (await getPlanet()).unitBuild
    expect(defenses.queue).toHaveLength(0)
    expect(defenses.activeBuild).toBeFalsy()
  })

  it('does not touch the other queues of the planet or of the other planets', async () => {
    const colony = await addColony()
    const waiting = [{ unitName: PROBE, amount: 1 }]
    await PlanetModel.updateMany({}, { 'unitBuild.spaceships.queue': waiting })
    await finishBuild('DEFENSE', [
      [CANNON, 1],
      [CANNON, 1]
    ])

    await gameEngine()

    expect(await TaskModel.countDocuments({ status: 'ERROR' })).toBe(2)
    for (const planet of [await getPlanet(), await getPlanet(colony)]) {
      expect(unitQueue(planet.unitBuild.spaceships.queue)).toEqual([[PROBE, 1]])
    }
  })
})

describe.each([
  {
    name: 'researches',
    expensive: EXPENSIVE,
    cheap: CHEAP,
    finish: finishResearch as (queue: string[]) => ReturnType<typeof saveTask>,
    getQueue: async () => [...(await getPlayer()).researches.queue]
  },
  {
    name: 'builds',
    expensive: CRUISER,
    cheap: PROBE,
    finish: (queue: string[]) =>
      finishBuild(
        'SPACESHIP',
        queue.map((name) => [name, 1])
      ),
    getQueue: async () =>
      (await getPlanet()).unitBuild.spaceships.queue.map(({ unitName }) => unitName)
  }
])('a long queue of $name', ({ expensive, cheap, finish, getQueue }) => {
  const LIMIT = continueQueue.MAX_QUEUE_REJECTIONS_PER_BATCH

  // Every item has one record, linked to the previous one, and only the valid one is paid.
  async function expectStarted(
    finishTask: Awaited<ReturnType<typeof saveTask>>,
    rejections: number
  ) {
    const starts = await getStarts()
    expect(starts).toHaveLength(rejections + 1)
    expect(starts.pop()).toEqual([cheap, 'PROCESSED'])
    expect(
      starts.every(([name, code]) => name === expensive && code === 'NO_RESOURCES_AVAILABLE')
    ).toBe(true)
    const tasks = await TaskModel.find({
      type: { $in: ['START_RESEARCH_TASK', 'START_BUILD_UNITS_TASK_TYPE'] }
    }).sort({ _id: 1 })
    const ids = [finishTask, ...tasks].map(({ _id }) => String(_id))
    expect(tasks.map(({ parentTaskId }) => parentTaskId)).toEqual(ids.slice(0, -1))
    expect(new Set(tasks.map(({ correlationId }) => correlationId))).toEqual(
      new Set([finishTask.correlationId])
    )
    expect(tasks.every(({ fromQueue }) => fromQueue)).toBe(true)
    expect(await getQueue()).toEqual([expensive, cheap])
    expect((await getPlanet()).resources).toBe(0)
    // the finish of the valid one
    expect(await TaskModel.countDocuments({ status: 'PENDING' })).toBe(1)
  }

  // Each batch has the start that was pending and the items that are rejected with it.
  it.each([
    ['the last one of a block', LIMIT, [LIMIT - 1], 2],
    ['the first one after a block', LIMIT + 1, [LIMIT], 2],
    ['the second one after a block', LIMIT + 2, [LIMIT, 0], 3],
    ['after several blocks', 2 * LIMIT + 50, [LIMIT, LIMIT, 47], 4]
  ])('starts the valid item when it is %s', async (_, rejections, blocks, batches) => {
    await setResources(100)
    const finishTask = await finish([...Array(rejections).fill(expensive), cheap, expensive, cheap])
    const save = jest.spyOn(taskRepository, 'saveRejectedTasks')
    const getPendingTasks = jest.spyOn(taskRepository, 'getPendingTasks')

    await gameEngine()

    expect(save.mock.calls.map(([rejected]) => rejected.length)).toEqual(blocks)
    expect(getPendingTasks).toHaveBeenCalledTimes(batches)
    await expectStarted(finishTask, rejections)
  })

  it.each([20, 50, 100, 150])('rejects %s items in only one batch', async (rejections) => {
    await finish(Array(rejections).fill(expensive))
    const getPendingTasks = jest.spyOn(taskRepository, 'getPendingTasks')

    await gameEngine()

    expect(getPendingTasks).toHaveBeenCalledTimes(1)
    expect(await TaskModel.countDocuments({ status: 'ERROR' })).toBe(rejections)
    expect(await TaskModel.countDocuments({ status: 'PENDING' })).toBe(0)
    expect(await getQueue()).toEqual([])
  })

  it('continues after an interruption between two blocks', async () => {
    await setResources(100)
    const rejections = LIMIT + 50
    const finishTask = await finish([...Array(rejections).fill(expensive), cheap, expensive, cheap])
    const { getPendingTasks } = taskRepository
    jest
      .spyOn(taskRepository, 'getPendingTasks')
      .mockImplementationOnce(getPendingTasks)
      .mockRejectedValueOnce(new Error('interrupted'))

    await gameEngine()
    // the first block is saved, and the next item is a pending start
    expect(await TaskModel.countDocuments({ status: 'ERROR' })).toBe(LIMIT + 1)
    expect(await TaskModel.countDocuments({ status: 'PENDING' })).toBe(1)
    expect(await getQueue()).toHaveLength(rejections - (LIMIT + 2) + 3)

    await gameEngine()
    await expectStarted(finishTask, rejections)
  })
})

// The rejections were processed one by one, with the rest of the second between them.
describe('the order of the second', () => {
  async function getResult() {
    const tasks = await TaskModel.find().sort({ _id: 1 }).lean()
    const indexes = new Map(tasks.map((task, index) => [String(task._id), index]))
    const player = await getPlayer()
    const planets = await PlanetModel.find().sort({ _id: 1 }).lean()
    const activeUnits = (activeBuild?: { unitName: string; amount: number }) =>
      activeBuild && [activeBuild.unitName, activeBuild.amount]
    return {
      tasks: tasks.map((task) => ({
        type: task.type,
        data: 'fleetId' in task.data ? undefined : { ...task.data, finishTaskId: undefined },
        status: task.status,
        errorCode: task.errorCode,
        errorDetails: task.errorDetails,
        executeTaskAt: task.executeTaskAt,
        processedAt: task.processedAt,
        fromQueue: task.fromQueue,
        isCancellable: task.isCancellable,
        history: task.history.map(({ taskStatus }) => taskStatus),
        parent: task.parentTaskId && indexes.get(task.parentTaskId)
      })),
      researchQueue: player.researches.queue,
      activeResearch: player.researches.activeResearch?.executeTaskAt,
      planets: planets.map(({ resources, unitBuild }) => ({
        resources,
        lines: Object.values(unitBuild).map(({ activeBuild, queue }) => [
          activeUnits(activeBuild),
          unitQueue(queue)
        ])
      }))
    }
  }

  async function addReturn(resources: number) {
    const taskId = new mongoose.Types.ObjectId()
    const probe = (await UnitModel.findOne({ name: PROBE }))!
    const fleet = await FleetModel.create({
      playerId: playerId(),
      fromPlanet: context.toPlanet._id,
      toPlanet: context.fromPlanet._id,
      units: [{ unit: probe._id, amount: 1 }],
      resources,
      fleetType: 'TRANSPORT_FLEET_TYPE',
      isReturning: true,
      startedAt: SECOND - 1_000,
      arriveAt: SECOND,
      duration: 1_000,
      taskId: String(taskId)
    })
    const data = { fleetId: String(fleet._id) }
    await TaskModel.create({
      _id: taskId,
      ...createTask({ type: 'FINISH_FLEET_UNITS_TASK', data, executeTaskAt: SECOND })
    })
  }

  async function resetGame() {
    await TaskModel.deleteMany({})
    await FleetModel.deleteMany({})
    await PlayerUnitsModel.deleteMany({})
    await PlayerModel.updateOne(
      { _id: playerId() },
      { perks: [], 'researches.researched': [], 'researches.queue': [] }
    )
    await PlayerModel.updateOne({ _id: playerId() }, { $unset: { 'researches.activeResearch': 1 } })
    const line = { queue: [] }
    await PlanetModel.updateMany(
      {},
      { resources: 0, unitBuild: { troops: line, spaceships: line, defenses: line } }
    )
    await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: SECOND - 1_000 })
  }

  const rejected = 'NO_RESOURCES_AVAILABLE'
  const scenarios: [string, () => Promise<unknown>, (string | undefined)[][]][] = [
    [
      'a long queue alone',
      async () => {
        await setResources(100)
        await finishResearch([EXPENSIVE, EXPENSIVE, EXPENSIVE, CHEAP, CHEAP])
      },
      [
        [EXPENSIVE, rejected],
        [EXPENSIVE, rejected],
        [EXPENSIVE, rejected],
        [CHEAP, 'PROCESSED']
      ]
    ],
    [
      // the second probe goes before the third research, and takes its resources
      'a research and a build that compete for the principal planet',
      async () => {
        await setResources(100)
        await finishResearch([EXPENSIVE, EXPENSIVE, CHEAP])
        await finishBuild('SPACESHIP', [
          [CRUISER, 1],
          [PROBE, 1]
        ])
      },
      [
        [EXPENSIVE, rejected],
        [EXPENSIVE, rejected],
        [CRUISER, rejected],
        [PROBE, 'PROCESSED'],
        [CHEAP, rejected]
      ]
    ],
    [
      'two planets that compete for the energy',
      async () => {
        const colony = await addColony()
        await setResources(100_000)
        await setResources(100_000, colony)
        await finishBuild('SPACESHIP', [
          [PROBE, 100],
          [PROBE, 50],
          [PROBE, 30]
        ])
        await finishBuild(
          'SPACESHIP',
          [
            [CRUISER, 30],
            [CRUISER, 10]
          ],
          { planet: colony }
        )
      },
      [
        [PROBE, 'INVALID_UNIT_AMOUNT'],
        [CRUISER, 'INVALID_UNIT_AMOUNT'],
        [PROBE, 'INVALID_UNIT_AMOUNT'],
        [CRUISER, 'PROCESSED'],
        [PROBE, 'INVALID_UNIT_AMOUNT']
      ]
    ],
    [
      // the second research can use the resources that arrive after the first one
      'a fleet that delivers resources',
      async () => {
        await finishResearch([EXPENSIVE, EXPENSIVE, CHEAP])
        await addReturn(200)
      },
      [
        [EXPENSIVE, rejected],
        [EXPENSIVE, 'PROCESSED']
      ]
    ],
    [
      'the refund of a cancelled build',
      async () => {
        await finishResearch([CHEAP, EXPENSIVE, CHEAP])
        const { _id } = await finishBuild('DEFENSE', [], { executeTaskAt: SECOND + 90_000 })
        await TaskModel.updateOne({ _id }, { 'data.build.resourceCost': 200 })
        await PlanetModel.updateOne(
          { _id: context.fromPlanet._id },
          { 'unitBuild.defenses.activeBuild.resourceCost': 200 }
        )
        const order = await saveTask(
          createTask({
            type: 'CANCEL_BUILD_UNITS_TASK',
            data: {
              playerId: playerId(),
              planetId: String(context.fromPlanet._id),
              finishTaskId: String(_id)
            },
            executeTaskAt: SECOND
          })
        )
        // received before the end of the build
        await TaskModel.collection.updateOne(
          { _id: order._id },
          { $set: { createdAt: new Date(SECOND) } }
        )
      },
      [
        [CHEAP, rejected],
        [EXPENSIVE, rejected],
        [CHEAP, 'PROCESSED']
      ]
    ]
  ]

  it.each(scenarios)('is the same with %s', async (_, prepare, starts) => {
    const canCheckQueue = jest.spyOn(continueQueue, 'canCheckQueue').mockReturnValue(false)
    await prepare()
    await gameEngine()
    const oneByOne = await getResult()
    canCheckQueue.mockRestore()

    await resetGame()
    await prepare()
    await gameEngine()

    expect(await getStarts()).toEqual(starts)
    expect(await getResult()).toEqual(oneByOne)
  })
})

describe('the integrity of the rejections', () => {
  const queue = [EXPENSIVE, EXPENSIVE, EXPENSIVE, CHEAP]

  async function expectNothingRejected() {
    expect(await TaskModel.countDocuments({ status: 'ERROR' })).toBe(0)
    expect(await TaskModel.countDocuments({ status: 'PENDING' })).toBe(1)
    // the first one is the pending start
    expect((await getPlayer()).researches.queue).toEqual(queue.slice(1))
  }

  async function expectCompleted() {
    await gameEngine()
    expect(await getStarts()).toEqual([
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [CHEAP, 'PROCESSED']
    ])
    expect((await getPlanet()).resources).toBe(0)
    expect(await TaskModel.countDocuments({ status: 'PENDING' })).toBe(1)
  }

  beforeEach(async () => {
    await setResources(100)
    await finishResearch(queue)
  })

  it('rolls back everything when the rejections cannot be saved', async () => {
    const { saveRejectedTasks } = taskRepository
    jest.spyOn(taskRepository, 'saveRejectedTasks').mockImplementationOnce(async (tasks) => {
      await saveRejectedTasks(tasks)
      throw new Error('storage error')
    })
    await gameEngine()
    await expectNothingRejected()
    await expectCompleted()
  })

  it('rolls back everything after an unexpected error, which is not a rejection', async () => {
    const original = planResearch.default
    const plan = jest.spyOn(planResearch, 'default').mockImplementation((player, id, second) => {
      if (id === String(findResearch(CHEAP)._id)) {
        throw new TypeError('bug')
      }
      return original(player, id, second)
    })
    await gameEngine()
    await expectNothingRejected()
    plan.mockRestore()
    await expectCompleted()
  })

  it('spends nothing when the finish task cannot be created', async () => {
    const { save } = TaskModel.prototype
    let fail = true
    jest.spyOn(TaskModel.prototype, 'save').mockImplementation(function (this: {
      type: string
      isNew: boolean
    }) {
      if (fail && this.isNew && this.type === 'FINISH_RESEARCH_TASK') {
        return Promise.reject(new Error('storage error'))
      }
      return save.call(this)
    })
    await gameEngine()
    expect((await getPlanet()).resources).toBe(100)
    expect((await getPlayer()).researches.activeResearch).toBeFalsy()
    fail = false
    await expectCompleted()
  })

  it('stops without changes when another engine takes the lock', async () => {
    const { guardProcessingLock } = engineRepository
    let guards = 0
    jest.spyOn(engineRepository, 'guardProcessingLock').mockImplementation(async (id, duration) => {
      guards++
      // production, finish, start, and now the rejection
      if (guards === 4) {
        await mongoose.connection
          .db!.collection('engine')
          .updateOne({}, { $set: { processingLockId: 'other' } })
      }
      return guardProcessingLock(id, duration)
    })
    await gameEngine()
    expect(guards).toBe(4)
    await expectNothingRejected()

    // the other engine ends without work
    await EngineState.updateOne(
      { _id: 'engine' },
      { processingLockId: null, processingLockExpiresAt: null }
    )
    await expectCompleted()
  })

  it('counts and logs every rejection once, also when MongoDB repeats the transaction', async () => {
    closeSecondsBefore(Infinity)
    await saveEngineStats()
    await EngineHourModel.deleteMany({})
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => {})
    const { saveRejectedTasks } = taskRepository
    jest.spyOn(taskRepository, 'saveRejectedTasks').mockImplementationOnce(async (tasks) => {
      await saveRejectedTasks(tasks)
      const error = new mongo.MongoServerError({ message: 'write conflict' })
      error.addErrorLabel('TransientTransactionError')
      throw error
    })

    await expectCompleted()

    closeSecondsBefore(Infinity)
    await saveEngineStats()
    const [hour] = await EngineHourModel.find().lean()
    expect(hour).toMatchObject({ processed: 2, rejected: 3, seconds: 1 })
    expect(hour.slowest[0]).toMatchObject({
      second: SECOND,
      tasks: 5,
      rejected: 3,
      retries: 1,
      tasksByType: { FINISH_RESEARCH_TASK: 1, START_RESEARCH_TASK: 4 }
    })
    const rejections = warn.mock.calls.map(([entry]) => entry as unknown as { taskId: string })
    const stored = await TaskModel.find({ status: 'ERROR' }).sort({ _id: 1 })
    expect(rejections.map(({ taskId }) => taskId)).toEqual(stored.map(({ _id }) => String(_id)))
    expect(rejections[1]).toMatchObject({
      event: 'task_rejected',
      errorCode: 'NO_RESOURCES_AVAILABLE',
      simulationSecond: SECOND
    })
  })
})

describe('the metrics of the rejections', () => {
  it.each([
    ['', 0],
    [', also when MongoDB repeats the transaction', 1]
  ])('have the time of a block and its attempts once%s', async (_, retries) => {
    closeSecondsBefore(Infinity)
    await saveEngineStats()
    await EngineHourModel.deleteMany({})
    await startMetrics()()
    await finishResearch(Array(20).fill(EXPENSIVE))
    // the clock advances every time that it is read
    let now = SECOND
    jest.spyOn(Date, 'now').mockImplementation(() => now++)
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => {})
    const info = jest.spyOn(logger, 'info').mockImplementation(() => {})
    const { saveRejectedTasks } = taskRepository
    const save = jest.spyOn(taskRepository, 'saveRejectedTasks')
    if (retries) {
      save.mockImplementationOnce(async (tasks) => {
        await saveRejectedTasks(tasks)
        const error = new mongo.MongoServerError({ message: 'write conflict' })
        error.addErrorLabel('TransientTransactionError')
        throw error
      })
    }

    await gameEngine()
    closeSecondsBefore(Infinity)
    await startMetrics()()

    type Entry = { event: string; durationMs: number; attempts: number; totalTaskMs: number }
    const logs = [...info.mock.calls, ...warn.mock.calls].map(([entry]) => entry as never as Entry)
    const [metrics] = logs.filter(({ event }) => event === 'engine_metrics')
    const [finished] = logs.filter(({ event }) => event === 'task_processed')
    const [first, ...items] = logs.filter(({ event }) => event === 'task_rejected')
    expect(items).toHaveLength(19)
    expect(items.every(({ durationMs, attempts }) => durationMs > 0 && attempts === 0)).toBe(true)
    expect(metrics).toMatchObject({ processed: 1, rejected: 20, handlerAttempts: 2 })
    // the logs read the clock a little later
    expect(metrics.totalTaskMs).toBeLessThanOrEqual(finished.durationMs + first.durationMs)

    const stored = await TaskModel.find({ status: 'ERROR' })
    expect(stored).toHaveLength(20)
    expect(stored.every(({ processingDuration }) => processingDuration! > 0)).toBe(true)
    const [hour] = await EngineHourModel.find().lean()
    expect(hour).toMatchObject({ processed: 1, rejected: 20, seconds: 1 })
    expect(hour.slowest).toMatchObject([
      {
        second: SECOND,
        tasks: 21,
        rejected: 20,
        retries,
        tasksByType: { FINISH_RESEARCH_TASK: 1, START_RESEARCH_TASK: 20 }
      }
    ])
    expect(hour.slowest[0].durationMs).toBeGreaterThanOrEqual(metrics.totalTaskMs)
  })
})

describe('the tasks of the version 0.0.1', () => {
  it('continues with a pending start that the previous version created', async () => {
    await setResources(100)
    await PlayerModel.updateOne({ _id: playerId() }, { 'researches.queue': [EXPENSIVE, CHEAP] })
    // without fromQueue, like the oldest ones
    await TaskModel.collection.insertOne({
      _id: new mongoose.Types.ObjectId(),
      type: 'START_RESEARCH_TASK',
      data: { playerId: playerId(), researchId: String(findResearch(EXPENSIVE)._id) },
      parentTaskId: String(new mongoose.Types.ObjectId()),
      status: 'PENDING',
      executeTaskAt: SECOND,
      isCancellable: false,
      processedAt: null,
      processingDuration: null,
      errorDetails: null,
      history: []
    } as never)

    await gameEngine()

    expect(await getStarts()).toEqual([
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [EXPENSIVE, 'NO_RESOURCES_AVAILABLE'],
      [CHEAP, 'PROCESSED']
    ])
  })

  it('does not take items of the queue for a malformed task', async () => {
    await PlayerModel.updateOne({ _id: playerId() }, { 'researches.queue': [EXPENSIVE] })
    const data = { playerId: playerId(), researchId: String(findResearch(CHEAP)._id) }
    const task = createTask({ type: 'START_RESEARCH_TASK', data, executeTaskAt: SECOND })
    await TaskModel.create({ ...task, data: { ...data, researchId: 'invalid' } })

    await gameEngine()

    expect(await TaskModel.countDocuments({ status: 'ERROR' })).toBe(1)
    expect((await getPlayer()).researches.queue).toEqual([EXPENSIVE])
  })
})
