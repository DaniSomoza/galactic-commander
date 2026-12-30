import { isArrivalPhaseTask } from './planetVisits'
import processArrivals from './processArrivals'
import { FINISH_CONQUEST_TASK_TYPE, FINISH_FLEET_TASK_TYPE } from '../../domain/types/ITask'
import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { taskOrder } from '../tasks/taskRegistry'
import executeTask, { Transaction } from '../tasks/taskExecutor'
import { validateTask } from '../../domain/tasks/taskValidation'
import processResourceProduction from './processResourceProduction'

export default async function processSecond(
  tasks: ITaskDocument[],
  second: number,
  transact: Transaction
) {
  const batch: ITaskDocument[] = []
  for (const task of tasks) {
    const invalid = validateTask(task)

    if (invalid) {
      await executeTask(task, second, transact, batch, invalid)
    } else {
      batch.push(task)
    }
  }
  await processResourceProduction(batch, second, transact)
  // Never re-query external commands after production. Only committed children can
  // enter a later phase. Earlier or same-phase children stay pending for the next batch.
  for (const type of taskOrder) {
    if (type === FINISH_CONQUEST_TASK_TYPE) {
      continue
    }
    if (type === FINISH_FLEET_TASK_TYPE) {
      batch.push(...(await processArrivals(batch.filter(isArrivalPhaseTask), second, transact)))
      continue
    }
    const phase = batch.filter((task) => task.type === type)
    phase.sort((a, b) => a._id.toString().localeCompare(b._id.toString()))
    for (const task of phase) {
      const children = await executeTask(task, second, transact, batch)
      for (const child of children) {
        if (child.parentTaskId === task._id.toString() && child.executeTaskAt === second) {
          batch.push(child)
        }
      }
    }
  }
}
