import { mongo } from 'mongoose'

import gameEngine from '../application/engine/game-engine'
import processTasks from '../application/engine/processTasks'
import { TASK_HANDLER } from '../application/tasks/taskRegistry'
import { createTask } from '../application/tasks/taskFactory'
import {
  DURATION_LIMITS,
  getDurationRange,
  getPercentile
} from '../domain/engine/durationHistogram'
import getServerHealth from '../domain/engine/getServerHealth'
import summarizeEngineHours from '../domain/engine/summarizeEngineHours'
import GameEngineError from '../domain/errors/GameEngineError'
import {
  FINISH_FLEET_TASK_TYPE,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  START_RESEARCH_TASK_TYPE
} from '../domain/types/ITask'
import {
  closeSecondsBefore,
  countBattle,
  countRetries,
  countTask,
  measureSecond,
  saveEngineStats
} from '../infrastructure/metrics/engineStats'
import { startMetrics } from '../infrastructure/metrics/engineMetrics'
import EngineFailureModel from '../infrastructure/mongodb/models/EngineFailureModel'
import EngineHourModel from '../infrastructure/mongodb/models/EngineHourModel'
import EngineOpenSecondModel from '../infrastructure/mongodb/models/EngineOpenSecondModel'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import runInTransaction from '../infrastructure/mongodb/runInTransaction'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import engineStatsRepository, {
  SLOWEST_PER_HOUR
} from '../infrastructure/mongodb/repositories/engineStatsRepository'

const HOUR = 3_600_000
// exact start of an hour
const START = 500_000 * HOUR

const originalHandler = TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler
const originalResearchHandler = TASK_HANDLER[START_RESEARCH_TASK_TYPE].handler
let now = START

beforeEach(async () => {
  now = START
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  await completeAndSave()
  await EngineHourModel.deleteMany({})
  await EngineFailureModel.deleteMany({})
  await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: START })
})
afterEach(() => {
  TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = originalHandler
  TASK_HANDLER[START_RESEARCH_TASK_TYPE].handler = originalResearchHandler
  jest.restoreAllMocks()
})

function addTask(executeTaskAt: number) {
  const data = { username: 'secret', email: 'secret@example.com', raceId: 'a'.repeat(24) }
  const task = createTask({ type: NEW_PLAYER_TASK_TYPE, data, executeTaskAt })
  return getTaskModel<NewPlayerTaskType>().create(task)
}

// The next cycle takes this time. MongoDB can ask to repeat a transaction, so the handler sets the
// time when it ends and does not add to it.
function takeTime(durationMs: number, startedAt = now) {
  TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
    now = startedAt + durationMs
    return []
  }
}

// Like the next cycle without tasks and the next periodic save.
async function completeAndSave() {
  closeSecondsBefore(Infinity)
  await saveEngineStats()
}

// MongoDB repeats the transaction after this error.
function transientError() {
  const error = new mongo.MongoServerError({ message: 'write conflict' })
  error.addErrorLabel('TransientTransactionError')
  return error
}

const getHours = () => EngineHourModel.find().sort({ _id: 1 }).lean()

describe('the measures of a second', () => {
  it('separates the duration of a second from the accumulated lag', async () => {
    await addTask(START + 1_000)
    await addTask(START + 2_000)
    now = START + 1_000
    takeTime(4_000)
    await gameEngine()
    takeTime(20)
    await gameEngine()
    await completeAndSave()

    const [hour] = await getHours()
    expect(hour.slowest).toMatchObject([
      { second: START + 1_000, durationMs: 4_000, lagStartMs: 0, lagEndMs: 4_000 },
      { second: START + 2_000, durationMs: 20, lagStartMs: 3_000, lagEndMs: 3_020 }
    ])
    expect(hour).toMatchObject({
      seconds: 2,
      totalMs: 4_020,
      slowSeconds: 1,
      longest: { value: 4_000, second: START + 1_000 },
      maxLag: { value: 4_000, second: START + 1_000 }
    })
  })

  it('saves the version of the game that did the last work of the second', async () => {
    const work = (version: string | undefined, second: number) => {
      jest.replaceProperty(process, 'env', { ...process.env, GAME_VERSION: version })
      return measureSecond(second, async () => {})
    }
    await work(undefined, START)
    await work('v0.0.1', START + 1_000)
    await work('v0.0.1', START + 2_000)
    // an update restarted the engine before the end of the second
    await work('v0.0.2', START + 2_000)
    await completeAndSave()

    const [hour] = await getHours()
    const versions = hour.slowest.map(({ second, version }) => [second - START, version])
    expect(Object.fromEntries(versions)).toEqual({ 0: undefined, 1000: 'v0.0.1', 2000: 'v0.0.2' })
    expect(hour.slowest.find(({ second }) => second === START)).not.toHaveProperty('version')
  })

  it('counts the tasks of a second by type and result, without their data', async () => {
    await addTask(START)
    await addTask(START)
    let isFirst = true
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
      if (isFirst) {
        isFirst = false
        throw new GameEngineError('INVALID_RACE')
      }
      return []
    }
    await gameEngine()
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 1, rejected: 1, failedCycles: 0 })
    expect(hour.mostTasks).toEqual({ value: 2, second: START })
    expect(hour.slowest).toEqual([
      {
        second: START,
        startedAt: START,
        endedAt: START,
        durationMs: 0,
        lagStartMs: 0,
        lagEndMs: 0,
        tasks: 2,
        tasksByType: { NEW_PLAYER_TASK: 2 },
        rejected: 1,
        retries: 0,
        failures: 0,
        battles: 0,
        battlePlayers: 0,
        battleUnits: 0
      }
    ])
    expect(JSON.stringify(hour)).not.toContain('secret')
    // a rejection is normal in the game
    expect(await EngineFailureModel.countDocuments()).toBe(0)
  })

  it('stores nothing when there are no tasks', async () => {
    await gameEngine()
    await completeAndSave()
    expect(await getHours()).toEqual([])
  })
})

describe('a second with several batches', () => {
  it('adds the batches of different cycles, without the wait between them', async () => {
    await addTask(START)
    takeTime(600)
    await gameEngine()
    // a periodic save in the middle does not divide the second
    await saveEngineStats()
    expect((await getHours()).flatMap(({ slowest }) => slowest ?? [])).toEqual([])

    now += 300
    const data = { playerId: 'a'.repeat(24), researchId: 'b'.repeat(24) }
    await getTaskModel().create(
      createTask({ type: START_RESEARCH_TASK_TYPE, data, executeTaskAt: START })
    )
    TASK_HANDLER[START_RESEARCH_TASK_TYPE].handler = async () => {
      now = START + 1_500
      return []
    }
    await gameEngine()

    // the next cycle closes the second, although it has no tasks
    now = START + 2_000
    await gameEngine()
    await saveEngineStats()
    const [hour, ...others] = await getHours()
    expect(others).toEqual([])
    expect(hour).toMatchObject({
      processed: 2,
      seconds: 1,
      totalMs: 1_200,
      slowSeconds: 1,
      histogram: { [getDurationRange(1_200)]: 1 },
      longest: { value: 1_200, second: START },
      maxLag: { value: 1_500, second: START },
      mostTasks: { value: 2, second: START }
    })
    expect(Object.keys(hour.histogram)).toHaveLength(1)
    expect(hour.slowest).toMatchObject([
      {
        second: START,
        startedAt: START,
        endedAt: START + 1_500,
        durationMs: 1_200,
        lagStartMs: 0,
        lagEndMs: 1_500,
        tasks: 2,
        tasksByType: { NEW_PLAYER_TASK: 1, START_RESEARCH_TASK: 1 }
      }
    ])
    expect(await EngineOpenSecondModel.countDocuments()).toBe(0)
  })

  it('counts two seconds of the same call separately', async () => {
    const tasks = [await addTask(START + 1_000), await addTask(START + 2_000)]
    now = START + 2_000
    takeTime(5)
    await processTasks(tasks, { lastProcessedTime: START })
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 2, seconds: 2, mostTasks: { value: 1 } })
  })

  it('saves the second in the hour when its work ended', async () => {
    await addTask(START + HOUR - 1_000)
    now = START + HOUR - 1_000
    takeTime(3_000)
    await gameEngine()
    await completeAndSave()
    const hours = await getHours()
    expect(hours.map(({ _id, seconds }) => [_id, seconds])).toEqual([[START + HOUR, 1]])
  })

  it('gives the totals of a second with a large battle and a repeated transaction', async () => {
    const work = (tasks: number, durationMs: number, count = () => {}) =>
      measureSecond(START, async () => {
        now += durationMs
        for (let i = 0; i < tasks; i++) {
          countTask(FINISH_FLEET_TASK_TYPE, 'processed')
        }
        count()
      })
    await work(200, 1_500)
    await work(300, 2_500, () => {
      countBattle(20, 200_000)
      countRetries(1)
    })
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour).toMatchObject({
      processed: 500,
      seconds: 1,
      slowSeconds: 1,
      longest: { value: 4_000, second: START },
      maxLag: { value: 4_000, second: START },
      mostTasks: { value: 500, second: START }
    })
    expect(hour.slowest).toMatchObject([
      {
        durationMs: 4_000,
        lagStartMs: 0,
        lagEndMs: 4_000,
        tasksByType: { FINISH_FLEET_UNITS_TASK: 500 },
        battles: 1,
        battlePlayers: 20,
        battleUnits: 200_000,
        retries: 1
      }
    ])
  })
})

describe('the transactions that MongoDB repeats', () => {
  async function getSecond() {
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour.slowest).toHaveLength(1)
    return hour.slowest[0]
  }

  it.each([0, 1])('counts %i repetitions of a single task', async (retries) => {
    await addTask(START)
    let attempts = 0
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
      if (attempts++ < retries) {
        throw transientError()
      }
      return []
    }
    await gameEngine()
    expect(await getSecond()).toMatchObject({ tasks: 1, retries, failures: 0 })
  })

  // Arrivals without a fleet are rejected inside the transaction that all of them share.
  async function addArrivals(amount: number) {
    for (let i = 0; i < amount; i++) {
      const data = { fleetId: 'f'.repeat(24) }
      await getTaskModel().create(
        createTask({ type: FINISH_FLEET_TASK_TYPE, data, executeTaskAt: START })
      )
    }
  }

  it.each([0, 1, 2])('counts %i repetitions of 5 arrivals once for all', async (retries) => {
    await addArrivals(5)
    const read = jest.spyOn(taskRepository, 'findPendingByIds')
    for (let i = 0; i < retries; i++) {
      read.mockRejectedValueOnce(transientError())
    }
    await gameEngine()
    expect(await getSecond()).toMatchObject({ tasks: 5, rejected: 5, retries, failures: 0 })
  })

  it('separates the repetitions from the attempts of the next cycles', async () => {
    await addArrivals(5)
    jest
      .spyOn(taskRepository, 'findPendingByIds')
      .mockRejectedValueOnce(transientError())
      .mockRejectedValueOnce(transientError())
      .mockRejectedValueOnce(new Error('unavailable'))
    await gameEngine()
    await gameEngine()
    expect(await getSecond()).toMatchObject({ tasks: 5, retries: 2, failures: 1 })
    expect(await EngineFailureModel.find().lean()).toHaveLength(5)
  })
})

describe('the storage', () => {
  it('adds the work after a restart to the same hour, and keeps the highest values', async () => {
    takeTime(100)
    await addTask(START)
    await gameEngine()
    await startMetrics()()
    await addTask(START + 1_000)
    now = START + 1_000
    takeTime(30)
    await gameEngine()
    closeSecondsBefore(Infinity)
    await startMetrics()()

    const hours = await getHours()
    expect(hours).toHaveLength(1)
    expect(hours[0]).toMatchObject({
      _id: START,
      processed: 2,
      seconds: 2,
      totalMs: 130,
      histogram: { [getDurationRange(100)]: 1, [getDurationRange(30)]: 1 },
      longest: { value: 100, second: START }
    })
  })

  it('uses one document for each hour with work', async () => {
    for (const time of [START, START + HOUR, START + HOUR * 5]) {
      await addTask(time)
      now = time
      takeTime(1)
      await gameEngine()
    }
    await completeAndSave()
    expect((await getHours()).map(({ _id }) => _id)).toEqual([
      START,
      START + HOUR,
      START + HOUR * 5
    ])
  })

  it('keeps only the slowest seconds of each hour, also when it saves several times', async () => {
    const measure = (durationMs: number) =>
      measureSecond(START + durationMs * 1_000, async () => {
        now += durationMs
      })
    for (let duration = 1; duration <= SLOWEST_PER_HOUR + 5; duration++) {
      await measure(duration)
      if (duration % 10 === 0) {
        await completeAndSave()
      }
    }
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour.seconds).toBe(SLOWEST_PER_HOUR + 5)
    expect(hour.slowest).toHaveLength(SLOWEST_PER_HOUR)
    expect(hour.slowest[0].durationMs).toBe(SLOWEST_PER_HOUR + 5)
    expect(hour.slowest[SLOWEST_PER_HOUR - 1].durationMs).toBe(6)
    const slowest = await engineStatsRepository.findSlowestSeconds(START, 3)
    expect(slowest.map(({ durationMs }) => durationMs)).toEqual([25, 24, 23])
    expect(await engineStatsRepository.findSlowestSeconds(START + HOUR, 3)).toEqual([])
    // the last ones, although all of them are in the same hour
    const last = await engineStatsRepository.findSlowestSeconds(slowest[1].endedAt, 9)
    expect(last.map(({ durationMs }) => durationMs)).toEqual([25, 24])
  })

  // Accepted for the alpha: keeping every second would need much more storage.
  it('can miss a second of the first partial hour, but its totals have it', async () => {
    const measure = (durationMs: number) =>
      measureSecond(now, async () => {
        now += durationMs
      })
    for (let i = 0; i < SLOWEST_PER_HOUR; i++) {
      await measure(5_000)
    }
    now = START + HOUR / 2
    await measure(4_000)
    await completeAndSave()
    expect(await engineStatsRepository.findSlowestSeconds(START + HOUR / 2, 10)).toEqual([])
    const [hour] = await getHours()
    expect(hour).toMatchObject({ seconds: 21, slowSeconds: 21, totalMs: 104_000 })
  })

  it('deletes the details after 30 days and keeps the totals', async () => {
    const measure = () => measureSecond(now, async () => {})
    await measure()
    now += 30 * 24 * HOUR
    await measure()
    await completeAndSave()
    expect(await engineStatsRepository.findSlowestSeconds(0, 9)).toHaveLength(2)
    now += HOUR
    await measure()
    await completeAndSave()
    const hours = await getHours()
    expect(hours.map(({ seconds, slowest }) => [seconds, slowest?.length])).toEqual([
      [1, undefined],
      [1, 1],
      [1, 1]
    ])
  })

  it('does not affect the game when the statistics cannot be saved', async () => {
    jest.spyOn(engineStatsRepository, 'addToHour').mockRejectedValue(new Error('database down'))
    takeTime(1)
    const task = await addTask(START)
    await gameEngine()
    closeSecondsBefore(Infinity)
    await expect(saveEngineStats()).resolves.toBeUndefined()
    expect(await getTaskModel().findById(task._id)).toMatchObject({ status: 'PROCESSED' })
  })
})

describe('the tasks with exceptions', () => {
  it('counts every attempt of a blocked task once, and its second when it works', async () => {
    const task = await addTask(START)
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
      throw new TypeError('secret@example.com is not a function')
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      now = START + attempt * 1_000
      await gameEngine()
    }
    // saved after each failed cycle, without waiting for the next minute
    await saveEngineStats()
    expect(await EngineFailureModel.find().lean()).toEqual([
      {
        _id: task._id.toString(),
        type: NEW_PLAYER_TASK_TYPE,
        error: 'TypeError',
        attempts: 4,
        firstFailedAt: START,
        lastFailedAt: START + 3_000
      }
    ])
    expect(await engineStatsRepository.findRepeatedFailures(4)).toHaveLength(1)
    expect(await engineStatsRepository.findRepeatedFailures(5)).toHaveLength(0)
    expect(await engineStatsRepository.countFailures(START + 3_000)).toBe(1)
    expect(await engineStatsRepository.countFailures(START + 3_001)).toBe(0)

    takeTime(1)
    await gameEngine()
    await completeAndSave()
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 1, rejected: 0, failedCycles: 4, seconds: 1 })
  })
})

describe('a second with exceptions', () => {
  // Runs one step in each call of the handler: its duration, and if it throws.
  function setSteps(steps: { ms: number; fails?: boolean }[]) {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
      const step = steps.shift()!
      now += step.ms
      if (step.fails) {
        throw new TypeError('secret')
      }
      return []
    }
  }

  async function expectTotals(expected: object) {
    now += 1_000
    await gameEngine()
    await saveEngineStats()
    const [hour] = await getHours()
    expect(hour.processed).toBe(await getTaskModel().countDocuments({ status: 'PROCESSED' }))
    expect(hour.seconds).toBe(1)
    expect(hour.slowest).toMatchObject([expected])
    return hour
  }

  it('keeps the work confirmed before the exception', async () => {
    await addTask(START)
    await addTask(START)
    setSteps([{ ms: 4_000 }, { ms: 0, fails: true }, { ms: 10 }])
    await gameEngine()
    await gameEngine()
    const hour = await expectTotals({
      durationMs: 4_010,
      tasks: 2,
      tasksByType: { NEW_PLAYER_TASK: 2 },
      failures: 1,
      retries: 0
    })
    expect(hour).toMatchObject({ slowSeconds: 1, mostTasks: { value: 2, second: START } })
  })

  it('adds the time of every failed attempt, also without confirmed tasks', async () => {
    await addTask(START)
    await addTask(START)
    await addTask(START)
    setSteps([
      { ms: 100, fails: true },
      { ms: 200 },
      { ms: 300 },
      { ms: 400, fails: true },
      { ms: 500, fails: true },
      { ms: 600 }
    ])
    for (let cycle = 0; cycle < 4; cycle++) {
      await gameEngine()
      // the waits are not work
      now += 50
    }
    await expectTotals({ durationMs: 2_100, tasks: 3, failures: 3 })
  })

  it('shows a blocked second before it is completed, without counting it', async () => {
    await addTask(START)
    await addTask(START)
    setSteps([{ ms: 40 }, ...Array.from({ length: 5 }, () => ({ ms: 10, fails: true }))])
    for (let cycle = 0; cycle < 5; cycle++) {
      await gameEngine()
    }
    await saveEngineStats()
    expect(await engineStatsRepository.findOpenSecond()).toMatchObject({
      second: START,
      tasks: 1,
      durationMs: 90,
      lagEndMs: 90,
      failures: 5
    })
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 1, failedCycles: 5 })
    expect(hour.seconds).toBe(0)
  })

  it('does not stop the game when the open second cannot be saved', async () => {
    jest.spyOn(engineStatsRepository, 'saveOpenSecond').mockRejectedValue(new Error('down'))
    const task = await addTask(START)
    setSteps([{ ms: 1, fails: true }, { ms: 1 }])
    await gameEngine()
    await gameEngine()
    expect(await getTaskModel().findById(task._id)).toMatchObject({ status: 'PROCESSED' })
  })
})

describe('the restarts', () => {
  // A new process has its own memory, and only shares the database with the previous one.
  async function startProcess() {
    let engine!: typeof import('../infrastructure/metrics/engineStats')
    jest.isolateModules(() => {
      jest.doMock('../infrastructure/mongodb/repositories/engineStatsRepository', () => ({
        __esModule: true,
        default: engineStatsRepository,
        SLOWEST_PER_HOUR
      }))
      jest.doMock('../infrastructure/mongodb/runInTransaction', () => ({
        __esModule: true,
        default: runInTransaction
      }))
      engine = jest.requireActual('../infrastructure/metrics/engineStats')
    })
    await engine.loadOpenSecond()
    return engine
  }
  type Engine = Awaited<ReturnType<typeof startProcess>>

  // Like a cycle that fails after confirming some tasks.
  async function failAttempt(engine: Engine, durationMs: number, count = () => {}) {
    const attempt = engine.measureSecond(START, async () => {
      now += durationMs
      count()
      throw new Error('test')
    })
    await expect(attempt).rejects.toThrow('test')
  }

  async function finish(engine: Engine, durationMs: number) {
    await engine.measureSecond(START, async () => {
      now += durationMs
      engine.countTask(NEW_PLAYER_TASK_TYPE, 'processed')
    })
    engine.closeSecondsBefore(Infinity)
  }

  it.each([1, 2, 5])('keeps the saved work after %i restarts without saving', async (restarts) => {
    let engine = await startProcess()
    await failAttempt(engine, 4_000)
    await engine.saveEngineStats()

    for (let i = 0; i < restarts; i++) {
      engine = await startProcess()
      // only the work that was not saved is lost
      await failAttempt(engine, 300)
    }
    engine = await startProcess()
    await finish(engine, 10)
    await engine.saveEngineStats()

    const [hour] = await getHours()
    expect(hour).toMatchObject({ seconds: 1, totalMs: 4_010, longest: { value: 4_010 } })
    expect(await engineStatsRepository.findOpenSecond()).toBeNull()
  })

  it('adds the attempts of several processes, with their tasks and battles', async () => {
    let engine = await startProcess()
    await failAttempt(engine, 1_000, () => {
      engine.countTask(NEW_PLAYER_TASK_TYPE, 'processed')
      engine.countTask(FINISH_FLEET_TASK_TYPE, 'rejected')
      engine.countBattle(20, 200_000)
      engine.countRetries(2)
    })
    await engine.saveEngineStats()
    for (let i = 0; i < 3; i++) {
      engine = await startProcess()
      await failAttempt(engine, 1_000)
      await engine.saveEngineStats()
      // the wait is not work, but it is lag
      now += 500
    }
    engine = await startProcess()
    await finish(engine, 10)
    await engine.saveEngineStats()

    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 2, rejected: 1, seconds: 1 })
    expect(hour.slowest).toEqual([
      {
        second: START,
        startedAt: START,
        endedAt: START + 5_510,
        durationMs: 4_010,
        lagStartMs: 0,
        lagEndMs: 5_510,
        tasks: 3,
        tasksByType: { NEW_PLAYER_TASK: 2, FINISH_FLEET_UNITS_TASK: 1 },
        rejected: 1,
        retries: 2,
        failures: 4,
        battles: 1,
        battlePlayers: 20,
        battleUnits: 200_000
      }
    ])
  })

  it('does not count a completed second again', async () => {
    let engine = await startProcess()
    await failAttempt(engine, 100)
    await engine.saveEngineStats()
    engine = await startProcess()
    await finish(engine, 10)
    // the next second is already open when the previous one is saved
    await engine.measureSecond(START + 1_000, async () => {
      now += 20
    })
    await engine.saveEngineStats()
    expect(await getHours()).toMatchObject([{ seconds: 1, totalMs: 110 }])
    expect(await engineStatsRepository.findOpenSecond()).toMatchObject({ second: START + 1_000 })

    for (let i = 0; i < 2; i++) {
      engine = await startProcess()
      engine.closeSecondsBefore(Infinity)
      await engine.saveEngineStats()
    }
    expect(await getHours()).toMatchObject([{ seconds: 2, totalMs: 130 }])
  })

  // The hour is already updated when the save stops, but not the open second.
  it.each(['crash', 'error'])('saves all or nothing after a %s', async (reason) => {
    let engine = await startProcess()
    await failAttempt(engine, 100)
    await engine.saveEngineStats()
    const [saved] = await getHours()

    await finish(engine, 10)
    const remove = jest
      .spyOn(engineStatsRepository, 'deleteOpenSecond')
      .mockRejectedValueOnce(new Error('down'))
    await engine.saveEngineStats()
    expect(remove).toHaveBeenCalledTimes(1)
    expect(await getHours()).toEqual([saved])
    expect(await engineStatsRepository.findOpenSecond()).toMatchObject({ durationMs: 100 })

    if (reason === 'crash') {
      engine = await startProcess()
      await finish(engine, 10)
    }
    // an error is saved again, without counting it twice
    await engine.saveEngineStats()
    await engine.saveEngineStats()
    expect(await getHours()).toMatchObject([{ processed: 1, seconds: 1, totalMs: 110 }])
    expect(await engineStatsRepository.findOpenSecond()).toBeNull()
  })

  it('saves everything when it stops during a periodic save', async () => {
    const engine = await startProcess()
    await failAttempt(engine, 100)
    let continueSave = () => {}
    const save = engineStatsRepository.saveOpenSecond
    jest.spyOn(engineStatsRepository, 'saveOpenSecond').mockImplementationOnce(async (stats) => {
      await new Promise<void>((resolve) => (continueSave = resolve))
      return save(stats)
    })
    const periodic = engine.saveEngineStats()
    while (!jest.mocked(engineStatsRepository.saveOpenSecond).mock.calls.length) {
      await new Promise((resolve) => setImmediate(resolve))
    }
    await failAttempt(engine, 200)
    const stop = engine.saveEngineStats()
    continueSave()
    await Promise.all([periodic, stop])
    expect(await engineStatsRepository.findOpenSecond()).toMatchObject({
      durationMs: 300,
      failures: 2
    })
  })

  it('does not wait for a slow save to continue the game', async () => {
    let continueSave = () => {}
    jest
      .spyOn(engineStatsRepository, 'saveOpenSecond')
      .mockImplementationOnce(() => new Promise<void>((resolve) => (continueSave = resolve)))
    const task = await addTask(START)
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async () => {
      throw new Error('test')
    }
    await gameEngine()
    takeTime(1)
    await gameEngine()
    expect(await getTaskModel().findById(task._id)).toMatchObject({ status: 'PROCESSED' })
    continueSave()
  })
})

describe('the summary', () => {
  it('puts each duration in its range', () => {
    expect([0, 10, 11, 5_000, 5_001].map(getDurationRange)).toEqual([0, 0, 1, 8, 9])
    expect(DURATION_LIMITS[getDurationRange(1_000)]).toBe(1_000)
  })

  it('approximates the percentiles, never over the longest second', () => {
    // 90 up to 10 ms, 8 up to 100 ms and 2 over 5 seconds
    const histogram = { 0: 90, 3: 8, 9: 2 }
    expect(getPercentile(histogram, 90, 7_000)).toBe(10)
    expect(getPercentile(histogram, 95, 7_000)).toBe(100)
    expect(getPercentile(histogram, 99, 7_000)).toBe(7_000)
    expect(getPercentile({ 0: 1 }, 99, 4)).toBe(4)
    expect(getPercentile({}, 95, 0)).toBe(0)
  })

  it('joins the hours', () => {
    const hour = {
      _id: START,
      processed: 5,
      rejected: 1,
      failedCycles: 0,
      seconds: 3,
      totalMs: 60,
      slowSeconds: 0,
      histogram: { 1: 3 },
      longest: { value: 25, second: 1 },
      maxLag: { value: 900, second: 1 },
      mostTasks: { value: 4, second: 1 }
    }
    const other = { ...hour, totalMs: 6_000, histogram: { 9: 1, 1: 2 }, slowSeconds: 1 }
    const longest = { value: 5_900, second: 2 }
    expect(summarizeEngineHours([hour, { ...other, longest }])).toEqual({
      processed: 10,
      rejected: 2,
      failedCycles: 0,
      seconds: 6,
      slowSeconds: 1,
      meanMs: 1_010,
      p95Ms: 5_900,
      p99Ms: 5_900,
      longest,
      maxLag: hour.maxLag,
      mostTasks: hour.mostTasks
    })
    expect(summarizeEngineHours([])).toMatchObject({ seconds: 0, meanMs: 0, p95Ms: 0 })
  })

  it.each([
    [0, false, 'OK'],
    [2_000, false, 'OK'],
    [3_000, false, 'WARNING'],
    [30_000, false, 'WARNING'],
    [31_000, false, 'CRITICAL'],
    [0, true, 'CRITICAL']
  ])('has a lag of %i ms and repeated failures: %s -> %s', (lag, hasFailures, health) => {
    expect(getServerHealth(lag, hasFailures)).toBe(health)
  })
})
