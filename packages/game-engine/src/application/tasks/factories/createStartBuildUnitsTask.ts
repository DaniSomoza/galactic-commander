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
  return createTask({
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
}

export default createStartBuildUnitsTask
