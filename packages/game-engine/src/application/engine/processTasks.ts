import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { IUniverseDocument } from '../../infrastructure/mongodb/models/UniverseModel'
import universeRepository from '../../infrastructure/mongodb/repositories/universeRepository'
import groupTasksBySeconds from './groupTasksBySeconds'
import runInTransaction from '../../infrastructure/mongodb/runInTransaction'
import processSecond from './processSecond'
import { Transaction } from '../tasks/taskExecutor'
// time that a universe stays locked without renewing the lock (see processUniverse)
export const PROCESSING_LOCK_DURATION = 60_000

// Processes the tasks second by second. Every task is processed in its own transaction (see
// taskExecutor). With processingLockId (the lock taken by processUniverse), the lock is renewed
// after every second and the processing stops if the lock was lost.
async function processTasks(
  tasks: ITaskDocument[],
  universe: IUniverseDocument,
  processingLockId?: string
) {
  const tasksGroupedBySeconds = groupTasksBySeconds(tasks, universe)

  const transact: Transaction = (work) =>
    runInTransaction(async () => {
      if (processingLockId) {
        await universeRepository.guardProcessingLock(
          universe._id,
          processingLockId,
          PROCESSING_LOCK_DURATION
        )
      }
      return work()
    })

  for (const batch of tasksGroupedBySeconds) {
    await processSecond(batch.tasks, batch.second, universe._id.toString(), transact)
    await updateLastProcessedTime(universe, batch.second, processingLockId)
    universe.lastProcessedTime = batch.second
  }
}
export default processTasks

async function updateLastProcessedTime(
  universe: IUniverseDocument,
  second: number,
  processingLockId?: string
) {
  if (!processingLockId) {
    await universeRepository.updateLastProcessedTime(universe._id, second)
    return
  }

  const isLockRenewed = await universeRepository.renewProcessingLock(
    universe._id,
    processingLockId,
    second,
    new Date().getTime(),
    PROCESSING_LOCK_DURATION
  )

  if (!isLockRenewed) {
    throw new Error(`processing lock lost for universe ${universe._id.toString()}`)
  }
}
