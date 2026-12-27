import { recordCycle } from '../../infrastructure/metrics/engineMetrics'
import { closeSecondsBefore, saveEngineStats } from '../../infrastructure/metrics/engineStats'
import { logger, failureContext } from '../../infrastructure/logging/engineLogger'
import { randomUUID } from 'crypto'

import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import engineRepository from '../../infrastructure/mongodb/repositories/engineRepository'
import getSecond from '../../domain/shared/getSecond'
import processTasks, { PROCESSING_LOCK_DURATION } from './processTasks'

// Bound catch-up work so a busy cycle cannot indefinitely delay shutdown or other cycles.
const MAX_BATCHES_PER_CYCLE = 100

// It never throws: an error is logged and the pending tasks are processed in the next cycle.
async function gameEngine() {
  const timestamp = Date.now()
  const currentSecond = getSecond(timestamp)
  const lockId = randomUUID()
  const log = logger.child({ cycleId: lockId })

  const state = await engineRepository
    .acquireProcessingLock(lockId, timestamp, PROCESSING_LOCK_DURATION)
    .catch((error) => {
      log.error({ event: 'lock_failed', ...failureContext(error) })
      return null
    })

  // another engine cycle is running
  if (!state) {
    recordCycle('lockMisses')
    log.debug({ event: 'cycle_skipped' })
    return
  }

  let selected = 0
  try {
    // A handler can schedule a finish between two already pending tasks. Re-read the
    // earliest due second after each batch, keeping the cycle cutoff fixed.
    for (let batch = 0; batch < MAX_BATCHES_PER_CYCLE; batch++) {
      const second = await taskRepository.getNextPendingSecond(
        currentSecond,
        state.lastProcessedTime
      )
      if (second === null) {
        const released = await engineRepository.releaseProcessingLock(lockId, currentSecond)
        if (!released) {
          throw new Error('Processing lock lost')
        }
        recordCycle('cycles')
        closeSecondsBefore(currentSecond)
        const stats = {
          event: 'cycle_finished',
          selected,
          batches: batch,
          durationMs: Date.now() - timestamp,
          simulationSecond: currentSecond
        }
        if (batch > 0) {
          log.info(stats)
        } else {
          log.debug(stats)
        }
        return
      }
      const tasks = await taskRepository.getPendingTasks(second)
      selected += tasks.length
      await processTasks(tasks, state, lockId)
    }

    recordCycle('catchUpLimits')
    log.warn({
      event: 'catch_up_limit',
      selected,
      batches: MAX_BATCHES_PER_CYCLE,
      lagMs: currentSecond - state.lastProcessedTime
    })
    // Leave the checkpoint at the last completed batch when there may still be work.
    await engineRepository.releaseProcessingLock(lockId)
  } catch (error) {
    recordCycle('cycleFailures')
    log.error({
      event: 'cycle_failed',
      selected,
      durationMs: Date.now() - timestamp,
      ...failureContext(error)
    })

    // the lastProcessedTime is not updated: the pending tasks are processed in the next cycle
    await engineRepository
      .releaseProcessingLock(lockId)
      .catch((error) => log.error({ event: 'release_failed', ...failureContext(error) }))
    // The owner must see at once a task that blocks the engine. The next cycle does not wait for it.
    void saveEngineStats()
  }
}

export default gameEngine
