import gameEngine from '../application/engine/game-engine'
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
import { NEW_PLAYER_TASK_TYPE, NewPlayerTaskType } from '../domain/types/ITask'
import { measureSecond, saveEngineStats } from '../infrastructure/metrics/engineStats'
import { startMetrics } from '../infrastructure/metrics/engineMetrics'
import EngineFailureModel from '../infrastructure/mongodb/models/EngineFailureModel'
import EngineHourModel from '../infrastructure/mongodb/models/EngineHourModel'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import engineStatsRepository, {
  SLOWEST_PER_HOUR
} from '../infrastructure/mongodb/repositories/engineStatsRepository'

const HOUR = 3_600_000
// exact start of an hour
const START = 500_000 * HOUR

const originalHandler = TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler
let now = START

beforeEach(async () => {
  now = START
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  await saveEngineStats()
  await EngineHourModel.deleteMany({})
  await EngineFailureModel.deleteMany({})
  await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: START })
})
afterEach(() => {
  TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = originalHandler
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
    await saveEngineStats()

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
    await saveEngineStats()
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 1, rejected: 1, failedCycles: 0 })
    expect(hour.mostTasks).toEqual({ value: 2, second: START })
    expect(hour.slowest).toEqual([
      {
        second: START,
        startedAt: START,
        durationMs: 0,
        lagStartMs: 0,
        lagEndMs: 0,
        tasks: 2,
        tasksByType: { NEW_PLAYER_TASK: 2 },
        rejected: 1,
        retries: 0,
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
    await saveEngineStats()
    expect(await getHours()).toEqual([])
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
    await saveEngineStats()
    expect((await getHours()).map(({ _id }) => _id)).toEqual([
      START,
      START + HOUR,
      START + HOUR * 5
    ])
  })

  it('keeps only the slowest seconds of each hour, also when it saves several times', async () => {
    const measure = (durationMs: number) =>
      measureSecond(START, async () => {
        now += durationMs
      })
    for (let duration = 1; duration <= SLOWEST_PER_HOUR + 5; duration++) {
      await measure(duration)
      if (duration % 10 === 0) {
        await saveEngineStats()
      }
    }
    await saveEngineStats()
    const [hour] = await getHours()
    expect(hour.seconds).toBe(SLOWEST_PER_HOUR + 5)
    expect(hour.slowest).toHaveLength(SLOWEST_PER_HOUR)
    expect(hour.slowest[0].durationMs).toBe(SLOWEST_PER_HOUR + 5)
    expect(hour.slowest[SLOWEST_PER_HOUR - 1].durationMs).toBe(6)
    const slowest = await engineStatsRepository.findSlowestSeconds(START, 3)
    expect(slowest.map(({ durationMs }) => durationMs)).toEqual([25, 24, 23])
    expect(await engineStatsRepository.findSlowestSeconds(START + HOUR, 3)).toEqual([])
  })

  it('deletes the details after 30 days and keeps the totals', async () => {
    const measure = () => measureSecond(now, async () => {})
    await measure()
    now += 30 * 24 * HOUR
    await measure()
    await saveEngineStats()
    expect(await engineStatsRepository.findSlowestSeconds(0, 9)).toHaveLength(2)
    now += HOUR
    await measure()
    await saveEngineStats()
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
    // saved in each failed cycle, without waiting for the next minute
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
    await saveEngineStats()
    const [hour] = await getHours()
    expect(hour).toMatchObject({ processed: 1, rejected: 0, failedCycles: 4, seconds: 1 })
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
