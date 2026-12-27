import { getDurationRange } from '../../domain/engine/durationHistogram'
import {
  EngineRecord,
  IEngineFailure,
  IEngineHour,
  SecondStats
} from '../../domain/types/IEngineStats'
import { TaskType } from '../../domain/types/ITask'
import { failureContext, logger } from '../logging/engineLogger'
import engineStatsRepository, {
  SLOWEST_PER_HOUR
} from '../mongodb/repositories/engineStatsRepository'

// Statistics of the server status page. They are kept in memory and saved every minute, outside the
// transactions of the game. A crash loses the last minute, and an error never affects the game.

const HOUR = 3_600_000
const SLOW_SECOND = 1_000
const DETAILS_RETENTION = 30 * 24 * HOUR

let hours = new Map<number, IEngineHour>()
let failures = new Map<string, IEngineFailure>()
// the simulation second that is being processed
let current: SecondStats | undefined

function getHour(): IEngineHour {
  const _id = Math.floor(Date.now() / HOUR) * HOUR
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

export function countTask(type: TaskType, outcome: 'processed' | 'rejected', attempts: number) {
  getHour()[outcome]++
  if (current) {
    current.tasks++
    current.tasksByType[type] = (current.tasksByType[type] ?? 0) + 1
    current.rejected += outcome === 'rejected' ? 1 : 0
    current.retries += Math.max(0, attempts - 1)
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

// Measures one simulation second. If it throws, the second is processed again and measured then.
export async function measureSecond(second: number, processSecond: () => Promise<void>) {
  const startedAt = Date.now()
  current = {
    second,
    startedAt,
    durationMs: 0,
    lagStartMs: Math.max(0, startedAt - second),
    lagEndMs: 0,
    tasks: 0,
    tasksByType: {},
    rejected: 0,
    retries: 0,
    battles: 0,
    battlePlayers: 0,
    battleUnits: 0
  }
  try {
    await processSecond()
    const endedAt = Date.now()
    current.durationMs = endedAt - startedAt
    current.lagEndMs = Math.max(0, endedAt - second)
    addSecond(current)
  } finally {
    current = undefined
  }
}

function addSecond(stats: SecondStats) {
  const { durationMs, second } = stats
  const hour = getHour()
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

export async function saveEngineStats() {
  const pendingHours = [...hours.values()]
  const pendingFailures = [...failures.values()]
  hours = new Map()
  failures = new Map()
  try {
    for (const hour of pendingHours) {
      await engineStatsRepository.addToHour(hour)
      await engineStatsRepository.deleteDetails(hour._id - DETAILS_RETENTION)
    }
    for (const failure of pendingFailures) {
      await engineStatsRepository.addFailure(failure)
    }
  } catch (error) {
    // not saved again: some of them could be counted twice
    logger.error({ event: 'engine_stats_failed', ...failureContext(error) })
  }
}
