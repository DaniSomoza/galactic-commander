import { randomUUID } from 'crypto'

import taskRepository from '../repositories/taskRepository'
import universeRepository from '../repositories/universeRepository'
import getSecond from '../helpers/getSecond'
import processTasks, { PROCESSING_LOCK_DURATION } from './processTasks'
import { IUniverseDocument } from '../models/UniverseModel'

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
    const tasks = await taskRepository.getPendingTasks(lockedUniverse._id, currentSecond)

    console.log(`[${currentSecond}] [${formatDate(currentSecond)}] --- tasks: ${tasks.length}`)

    if (tasks.length > 0) {
      await processTasks(tasks, lockedUniverse, lockId)
    }

    await universeRepository.releaseProcessingLock(lockedUniverse._id, lockId, currentSecond)
  } catch (error) {
    console.error(`error processing the universe ${universe._id.toString()}`, error)

    // the lastProcessedTime is not updated: the pending tasks are processed in the next cycle
    await universeRepository
      .releaseProcessingLock(lockedUniverse._id, lockId)
      .catch((error) => console.error('error releasing the universe lock', error))
  }
}

export default processUniverse

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(new Date(timestamp))
}
