import { createTask, ParentTask } from '../taskFactory'
import {
  ITask,
  START_BUILD_UNITS_TASK_TYPE,
  StartBuildUnitsTaskType
} from '../../../domain/types/ITask'
import getSecond from '../../../domain/shared/getSecond'

function createStartBuildUnitsTask(
  universeId: string,
  playerId: string,
  planetId: string,
  unitId: string,
  amount: number,
  executeTaskAt?: number,
  parent?: ParentTask
): ITask<StartBuildUnitsTaskType> {
  const task = createTask({
    type: START_BUILD_UNITS_TASK_TYPE,

    universeId,

    data: {
      playerId,
      planetId,
      build: {
        unitId,
        amount
      }
    },

    executeTaskAt: executeTaskAt == null ? null : getSecond(executeTaskAt),
    parent
  })
  if (parent) {
    task.fromQueue = true
  }
  return task
}

export default createStartBuildUnitsTask
