import { randomUUID } from 'crypto'

import taskRepository from '../repositories/taskRepository'
import universeRepository from '../repositories/universeRepository'
import getSecond from '../helpers/getSecond'
import processTasks, { PROCESSING_LOCK_DURATION } from './processTasks'
import { IUniverseDocument } from '../models/UniverseModel'

// Bound catch-up work so a busy universe cannot indefinitely delay shutdown or other cycles.
const MAX_BATCHES_PER_CYCLE = 100

// Processes the pending tasks of the universe. The universe is locked atomically first, so the
// same universe is never processed by two engine cycles (or two engine replicas) at the same time.
// It never throws: an error is logged and the pending tasks are processed in the next cycle.
async function processUniverse(universe: IUniverseDocument) {
  const timestamp = new Date().getTime()
  const currentSecond = getSecond(timestamp)
  const lockId = randomUUID()

  const lockedUniverse = await universeRepository
    .acquireProcessingLock(universe._id, lockId, timestamp, PROCESSING_LOCK_DURATION)
    .catch((error) => {
      console.error(`error locking the universe ${universe._id.toString()}`, error)
      return null
    })

  // another engine cycle is processing this universe
  if (!lockedUniverse) {
    return
  }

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
        await universeRepository.releaseProcessingLock(lockedUniverse._id, lockId, currentSecond)
        return
      }
      const tasks = await taskRepository.getPendingTasks(lockedUniverse._id, second)
      await processTasks(tasks, lockedUniverse, lockId)
    }

    // Leave the checkpoint at the last completed batch when there may still be work.
    await universeRepository.releaseProcessingLock(lockedUniverse._id, lockId)
  } catch (error) {
    console.error(`error processing the universe ${universe._id.toString()}`, error)

    // the lastProcessedTime is not updated: the pending tasks are processed in the next cycle
    await universeRepository
      .releaseProcessingLock(lockedUniverse._id, lockId)
      .catch((error) => console.error('error releasing the universe lock', error))
  }
}

export default processUniverse
