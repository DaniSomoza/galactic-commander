import { createTask, ParentTask } from '../taskFactory'
import {
  StartFleetTaskData,
  ITask,
  START_FLEET_TASK_TYPE,
  StartFleetTaskType
} from '../../../domain/types/ITask'
import getSecond from '../../../domain/shared/getSecond'

function createStartFleetTask(
  universeId: string,
  fleetData: StartFleetTaskData,
  executeTaskAt?: number,
  parent?: ParentTask
): ITask<StartFleetTaskType> {
  return createTask({
    type: START_FLEET_TASK_TYPE,

    universeId,

    data: fleetData,
    executeTaskAt: executeTaskAt == null ? null : getSecond(executeTaskAt),
    parent
  })
}

export default createStartFleetTask
