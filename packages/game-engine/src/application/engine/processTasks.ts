import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import engineRepository from '../../infrastructure/mongodb/repositories/engineRepository'
import groupTasksBySeconds from './groupTasksBySeconds'
import runInTransaction from '../../infrastructure/mongodb/runInTransaction'
import processSecond from './processSecond'
import { Transaction } from '../tasks/taskExecutor'

export const PROCESSING_LOCK_DURATION = 60_000

// Each second has one transaction for arrivals and one per other task.
// With processingLockId (the lock taken by gameEngine), the lock is renewed
// after every second and the processing stops if the lock was lost.
async function processTasks(
  tasks: ITaskDocument[],
  state: { lastProcessedTime: number },
  processingLockId?: string
) {
  const tasksGroupedBySeconds = groupTasksBySeconds(tasks, state)

  const transact: Transaction = (work) =>
    runInTransaction(async () => {
      if (processingLockId) {
        await engineRepository.guardProcessingLock(processingLockId, PROCESSING_LOCK_DURATION)
      }
      return work()
    })

  for (const batch of tasksGroupedBySeconds) {
    await processSecond(batch.tasks, batch.second, transact)
    await updateLastProcessedTime(batch.second, processingLockId)
    state.lastProcessedTime = batch.second
  }
}
export default processTasks

async function updateLastProcessedTime(second: number, processingLockId?: string) {
  if (!processingLockId) {
    await engineRepository.updateLastProcessedTime(second)
    return
  }

  const isLockRenewed = await engineRepository.renewProcessingLock(
    processingLockId,
    second,
    new Date().getTime(),
    PROCESSING_LOCK_DURATION
  )

  if (!isLockRenewed) {
    throw new Error(`processing lock lost`)
  }
}
