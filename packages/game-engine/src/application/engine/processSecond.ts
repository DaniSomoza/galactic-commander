import combatArrivals from './combatArrivals'
import { FINISH_FLEET_TASK_TYPE, FinishFleetTaskType } from '../../domain/types/ITask'
import { ITaskTypeDocument, ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { taskOrder } from '../tasks/taskRegistry'
import executeTask, { Transaction } from '../tasks/taskExecutor'
import { validateTask } from '../../domain/tasks/taskValidation'
import processResourceProduction from './processResourceProduction'

export default async function processSecond(
  tasks: ITaskDocument[],
  second: number,
  universeId: string,
  transact: Transaction
) {
  const batch: ITaskDocument[] = []
  for (const task of tasks) {
    if (task.universeId !== universeId) {
      throw new Error('Task outside the locked universe')
    }

    const invalid = validateTask(task)

    if (invalid) {
      await executeTask(task, second, transact, invalid)
    } else {
      batch.push(task)
    }
  }
  await processResourceProduction(batch, second, transact, universeId)
  // Never re-query external commands after production. Only committed children can
  // enter a later phase. Earlier or same-phase children stay pending for the next batch.
  for (const type of taskOrder) {
    const phase = batch
      .filter((task) => task.type === type)
      .sort((a, b) => a._id.toString().localeCompare(b._id.toString()))
    const handled =
      type === FINISH_FLEET_TASK_TYPE
        ? await combatArrivals(phase as ITaskTypeDocument<FinishFleetTaskType>[], second, transact)
        : undefined
    for (const task of phase) {
      if (handled && 'toPlanetId' in task.data && handled.has(task.data.toPlanetId)) {
        continue
      }
      const children = await executeTask(task, second, transact)
      for (const child of children) {
        if (child.parentTaskId === task._id.toString() && child.executeTaskAt === second) {
          batch.push(child)
        }
      }
    }
  }
}
