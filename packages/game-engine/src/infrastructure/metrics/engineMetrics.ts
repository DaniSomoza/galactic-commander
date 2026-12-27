import { TaskType } from '../../domain/types/ITask'
import { logger } from '../logging/engineLogger'
import { countFailedCycle, countTask, saveEngineStats } from './engineStats'

function emptyWindow() {
  return {
    processed: 0,
    rejected: 0,
    failed: 0,
    skipped: 0,
    cycles: 0,
    cycleFailures: 0,
    lockMisses: 0,
    catchUpLimits: 0,
    maxLagMs: 0,
    totalTaskMs: 0,
    handlerAttempts: 0
  }
}

let counters = emptyWindow()

export function recordTask(
  type: TaskType,
  outcome: 'processed' | 'rejected' | 'failed' | 'skipped',
  lagMs: number,
  durationMs: number,
  attempts: number
) {
  counters[outcome]++
  counters.maxLagMs = Math.max(counters.maxLagMs, lagMs)
  counters.totalTaskMs += durationMs
  counters.handlerAttempts += attempts
  if (outcome === 'processed' || outcome === 'rejected') {
    countTask(type, outcome, attempts)
  }
}

export function recordCycle(outcome: 'cycles' | 'cycleFailures' | 'lockMisses' | 'catchUpLimits') {
  counters[outcome]++
  if (outcome === 'cycleFailures') {
    countFailedCycle()
  }
}

export function startMetrics() {
  let start = Date.now()
  function flush() {
    const now = Date.now()
    logger.info({ event: 'engine_metrics', windowMs: now - start, ...counters })
    counters = emptyWindow()
    start = now
    return saveEngineStats()
  }
  const timer = setInterval(flush, 60_000)
  timer.unref()
  return async () => {
    clearInterval(timer)
    await flush()
  }
}
