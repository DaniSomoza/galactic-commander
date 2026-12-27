import {
  ITaskDocument,
  ITaskTypeDocument
} from 'game-engine/infrastructure/mongodb/models/TaskModel'

import { StartBuildUnitsTaskData, TaskType, TaskTypesTypes } from '../types/Task'

function cleanTaskFields<T extends TaskTypesTypes>(task: ITaskTypeDocument<T>): TaskType<T>
function cleanTaskFields(task: ITaskDocument): TaskType<TaskTypesTypes> {
  const {
    _id,
    type,
    data,
    isCancellable,
    status,
    executeTaskAt,
    processedAt,
    processingDuration,
    history,
    errorDetails
  } = task

  return {
    taskId: _id.toString(),
    type,
    data: cleanTaskDataFields(data),
    isCancellable,
    status,
    executeTaskAt,
    processedAt,
    processingDuration,
    history,
    errorCode: task.errorCode,
    errorDetails
  }
}

export default cleanTaskFields

function cleanTaskDataFields(taskData: ITaskDocument['data']): TaskType<TaskTypesTypes>['data'] {
  if ('command' in taskData) {
    return { action: taskData.command.action }
  }
  // StartFleetTaskType or ContinueExplorationTaskType
  if ('units' in taskData) {
    const units = taskData.units.map(({ unit, amount }) => ({ unit: { name: unit.name }, amount }))
    return { ...taskData, units }
  }
  if ('queue' in taskData) {
    return taskData
  }
  // NewPlayerTaskType
  if ('username' in taskData) {
    const { username, email, raceId } = taskData
    return { username, email, raceId }
  }

  // FinishResearchTaskType
  if ('researchDuration' in taskData) {
    const { playerId, researchId, researchDuration, researchResourceCost } = taskData
    return {
      playerId,
      researchId,
      researchDuration,
      researchResourceCost
    }
  }

  // StartResearchTaskType
  if ('researchId' in taskData) {
    const { playerId, researchId } = taskData

    return { playerId, researchId }
  }

  // StartBuildUnitsTaskType or FinishBuildUnitsTaskType
  return taskData as StartBuildUnitsTaskData
}
