import { recordCycle } from '../../infrastructure/metrics/engineMetrics'
import { logger, failureContext } from '../../infrastructure/logging/engineLogger'
import { randomUUID } from 'crypto'

import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import universeRepository from '../../infrastructure/mongodb/repositories/universeRepository'
import getSecond from '../../domain/shared/getSecond'
import processTasks, { PROCESSING_LOCK_DURATION } from './processTasks'
import { IUniverseDocument } from '../../infrastructure/mongodb/models/UniverseModel'

// Bound catch-up work so a busy universe cannot indefinitely delay shutdown or other cycles.
const MAX_BATCHES_PER_CYCLE = 100

// Processes the pending tasks of the universe. The universe is locked atomically first, so the
// same universe is never processed by two engine cycles (or two engine replicas) at the same time.
// It never throws: an error is logged and the pending tasks are processed in the next cycle.
async function processUniverse(universe: IUniverseDocument) {
  const timestamp = new Date().getTime()
  const currentSecond = getSecond(timestamp)
  const lockId = randomUUID()
  const log = logger.child({ universeId: universe._id.toString(), cycleId: lockId })

  const lockedUniverse = await universeRepository
    .acquireProcessingLock(universe._id, lockId, timestamp, PROCESSING_LOCK_DURATION)
    .catch((error) => {
      log.error({ event: 'lock_failed', ...failureContext(error) })
      return null
    })

  // another engine cycle is processing this universe
  if (!lockedUniverse) {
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
        lockedUniverse._id,
        currentSecond,
        lockedUniverse.lastProcessedTime
      )
      if (second === null) {
        const released = await universeRepository.releaseProcessingLock(
          lockedUniverse._id,
          lockId,
          currentSecond
        )
        if (!released) {
          throw new Error('Processing lock lost')
        }
        recordCycle('cycles')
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
      const tasks = await taskRepository.getPendingTasks(lockedUniverse._id, second)
      selected += tasks.length
      await processTasks(tasks, lockedUniverse, lockId)
    }

    recordCycle('catchUpLimits')
    log.warn({
      event: 'catch_up_limit',
      selected,
      batches: MAX_BATCHES_PER_CYCLE,
      lagMs: currentSecond - lockedUniverse.lastProcessedTime
    })
    // Leave the checkpoint at the last completed batch when there may still be work.
    await universeRepository.releaseProcessingLock(lockedUniverse._id, lockId)
  } catch (error) {
    recordCycle('cycleFailures')
    log.error({
      event: 'cycle_failed',
      selected,
      durationMs: Date.now() - timestamp,
      ...failureContext(error)
    })

    // the lastProcessedTime is not updated: the pending tasks are processed in the next cycle
    await universeRepository
      .releaseProcessingLock(lockedUniverse._id, lockId)
      .catch((error) => log.error({ event: 'release_failed', ...failureContext(error) }))
  }
}

export default processUniverse
