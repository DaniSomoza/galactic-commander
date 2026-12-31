import getStartOfHour, { HOUR } from '../../domain/engine/getStartOfHour'
import { getDurationRange } from '../../domain/engine/durationHistogram'
import {
  EngineRecord,
  IEngineFailure,
  IEngineHour,
  SecondStats
} from '../../domain/types/IEngineStats'
import { TaskType } from '../../domain/types/ITask'
import runInTransaction from '../mongodb/runInTransaction'
import { failureContext, logger } from '../logging/engineLogger'
import engineStatsRepository, {
  SLOWEST_PER_HOUR
} from '../mongodb/repositories/engineStatsRepository'

// Statistics of the server status page. They are kept in memory and saved every minute, outside the
// transactions of the game. A crash loses the last minute, and an error never affects the game.

const SLOW_SECOND = 1_000
const DETAILS_RETENTION = 30 * 24 * HOUR
// if the storage fails for a long time, the oldest values are discarded
const MAX_UNSAVED = 60

let hours = new Map<number, IEngineHour>()
let failures = new Map<string, IEngineFailure>()
// The last simulation second with work. It is open until the clock of the engine passes it, because
// it can still have more batches or attempts.
let current: SecondStats | undefined
let isOpenSecondSaved = false
// Values of the saves that failed, to try them again.
let unsaved: { hours: Map<number, IEngineHour>; failures: Map<string, IEngineFailure> }[] = []
let runningSave = Promise.resolve()
let waitingSave: Promise<void> | undefined

function getHour(time = Date.now()): IEngineHour {
  const _id = getStartOfHour(time)
  const hour = hours.get(_id) ?? {
    _id,
    processed: 0,
    rejected: 0,
    failedCycles: 0,
    seconds: 0,
    totalMs: 0,
    slowSeconds: 0,
    histogram: {},
    slowest: []
  }
  hours.set(_id, hour)
  return hour
}

function getHighest(record: EngineRecord | undefined, value: number, second: number) {
  return record && record.value >= value ? record : { value, second }
}

export function countTask(type: TaskType, outcome: 'processed' | 'rejected') {
  getHour()[outcome]++
  if (current) {
    current.tasks++
    current.tasksByType[type] = (current.tasksByType[type] ?? 0) + 1
    current.rejected += outcome === 'rejected' ? 1 : 0
  }
}

export function countRetries(retries: number) {
  if (current) {
    current.retries += retries
  }
}

export function countBattle(players: number, units: number) {
  if (current) {
    current.battles++
    current.battlePlayers += players
    current.battleUnits += units
  }
}

export function countFailedCycle() {
  getHour().failedCycles++
}

export function countFailure(taskId: string, type: TaskType, error: string) {
  const now = Date.now()
  const failure = failures.get(taskId)
  failures.set(taskId, {
    _id: taskId,
    type,
    error,
    attempts: (failure?.attempts ?? 0) + 1,
    firstFailedAt: failure?.firstFailedAt ?? now,
    lastFailedAt: now
  })
}

// Measures a batch of a simulation second, also when it fails: the tasks that were confirmed before the
// exception are not processed again.
export async function measureSecond(second: number, processSecond: () => Promise<void>) {
  const startedAt = Date.now()
  if (current?.second !== second) {
    closeSecond()
  }
  current ??= {
    second,
    startedAt,
    endedAt: startedAt,
    durationMs: 0,
    lagStartMs: Math.max(0, startedAt - second),
    lagEndMs: 0,
    tasks: 0,
    tasksByType: {},
    rejected: 0,
    retries: 0,
    failures: 0,
    battles: 0,
    battlePlayers: 0,
    battleUnits: 0
  }
  const stats = current
  if (process.env.GAME_VERSION) {
    stats.version = process.env.GAME_VERSION
  }
  try {
    await processSecond()
  } catch (error) {
    stats.failures++
    throw error
  } finally {
    stats.endedAt = Date.now()
    stats.durationMs += stats.endedAt - startedAt
    stats.lagEndMs = Math.max(0, stats.endedAt - second)
  }
}

// The clock of the engine is in this second, so the previous ones cannot have more tasks.
export function closeSecondsBefore(second: number) {
  if (current && current.second < second) {
    closeSecond()
  }
}

function closeSecond() {
  if (current) {
    addSecond(current)
    current = undefined
  }
}

function addSecond(stats: SecondStats) {
  const { durationMs, second } = stats
  const hour = getHour(stats.endedAt)
  const range = getDurationRange(durationMs)
  hour.seconds++
  hour.totalMs += durationMs
  hour.slowSeconds += durationMs > SLOW_SECOND ? 1 : 0
  hour.histogram[range] = (hour.histogram[range] ?? 0) + 1
  hour.longest = getHighest(hour.longest, durationMs, second)
  hour.maxLag = getHighest(hour.maxLag, stats.lagEndMs, second)
  hour.mostTasks = getHighest(hour.mostTasks, stats.tasks, second)
  hour.slowest = [...hour.slowest, stats]
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, SLOWEST_PER_HOUR)
}

// One save at a time, so an old open second never replaces a newer one. The calls that arrive while one
// is running share the next one.
export function saveEngineStats() {
  waitingSave ??= runningSave.then(() => {
    waitingSave = undefined
    runningSave = save()
    return runningSave
  })
  return waitingSave
}

async function save() {
  const openSecond = structuredClone(current)
  if (hours.size || failures.size) {
    unsaved = [...unsaved, { hours, failures }].slice(-MAX_UNSAVED)
    hours = new Map()
    failures = new Map()
  }
  if (!openSecond && !isOpenSecondSaved && !unsaved.length) {
    return
  }
  try {
    // All or nothing: a second leaves the open document only when its hour has it. After a crash or an
    // error, MongoDB has the values of the previous save, so nothing is lost or counted twice.
    await runInTransaction(async () => {
      for (const { hours, failures } of unsaved) {
        for (const hour of hours.values()) {
          await engineStatsRepository.addToHour(hour)
        }
        for (const failure of failures.values()) {
          await engineStatsRepository.addFailure(failure)
        }
      }
      if (openSecond) {
        await engineStatsRepository.saveOpenSecond(openSecond)
      } else {
        await engineStatsRepository.deleteOpenSecond()
      }
    })
    unsaved = []
    isOpenSecondSaved = !!openSecond
    await engineStatsRepository.deleteDetails(getStartOfHour(Date.now()) - DETAILS_RETENTION)
  } catch (error) {
    logger.error({ event: 'engine_stats_failed', ...failureContext(error) })
  }
}

// When the engine starts, it continues with the second that the previous process left open. The saved
// one stays until the next save replaces it, because this process can stop before.
export async function loadOpenSecond() {
  try {
    current = (await engineStatsRepository.findOpenSecond()) ?? undefined
    isOpenSecondSaved = !!current
  } catch (error) {
    logger.error({ event: 'engine_stats_failed', ...failureContext(error) })
  }
}
