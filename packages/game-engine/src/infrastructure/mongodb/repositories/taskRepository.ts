import mongoose from 'mongoose'

import getTaskModel from '../models/TaskModel'
import {
  ERROR_TASK_STATUS,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  START_BUILD_UNITS_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  StartBuildUnitsTaskType,
  StartFleetTaskType,
  StartResearchTaskType,
  TaskStatus,
  TaskType
} from '../../../domain/types/ITask'

// Null sorts first in MongoDB. Immediate tasks belong to the last processed second.
async function getNextPendingSecond(
  universeId: mongoose.Types.ObjectId,
  cutoff: number,
  lastProcessedTime: number
) {
  const first = await getTaskModel()
    .findOne({
      universeId: universeId.toString(),
      status: PENDING_TASK_STATUS,
      $or: [{ executeTaskAt: { $lte: cutoff } }, { executeTaskAt: null }]
    })
    .sort({ executeTaskAt: 1 })
    .select('executeTaskAt')
    .lean()
    .exec()

  return first ? (first.executeTaskAt ?? lastProcessedTime) : null
}

async function getPendingTasks(universeId: mongoose.Types.ObjectId, second: number) {
  const taskModel = getTaskModel<TaskType>()
  return taskModel
    .find({
      status: PENDING_TASK_STATUS,
      universeId: universeId.toString(),
      $or: [{ executeTaskAt: { $lte: second } }, { executeTaskAt: null }]
    })
    .sort({ _id: 1 })
    .exec()
}

async function getPendingTasksByType(
  universeId: mongoose.Types.ObjectId,
  second: number,
  type: TaskType
) {
  const taskModel = getTaskModel<TaskType>()
  return taskModel
    .find({
      status: PENDING_TASK_STATUS,
      universeId: universeId.toString(),
      type,
      $or: [{ executeTaskAt: { $lte: second } }, { executeTaskAt: null }]
    })
    .sort({ _id: 1 })
    .exec()
}

type ProcessedTaskStatus = typeof PROCESSED_TASK_STATUS | typeof ERROR_TASK_STATUS

type ProcessedTaskUpdate = {
  status: ProcessedTaskStatus
  errorCode: ITask<TaskType>['errorCode']
  errorDetails: string | null
  processedAt: number
  processingDuration: number
}

// Stores the result of a task only if it is still pending (a task is never processed twice).
// Returns false if the task was already processed or cancelled.
async function updatePendingTaskStatus(
  taskId: mongoose.Types.ObjectId,
  { status, errorDetails, errorCode, processedAt, processingDuration }: ProcessedTaskUpdate
) {
  const taskModel = getTaskModel<TaskType>()
  const { matchedCount } = await taskModel
    .updateOne(
      { _id: taskId, status: PENDING_TASK_STATUS },
      {
        $set: {
          status,
          errorDetails,
          errorCode,
          processedAt,
          processingDuration,
          isCancellable: false
        },
        $push: { history: { taskStatus: status, updatedAt: new Date().getTime() } }
      }
    )
    .exec()

  return matchedCount === 1
}

async function saveTask<T extends TaskType>(task: ITask<T>) {
  const Task = getTaskModel<T>()
  return new Task(task).save()
}

async function findNewPlayerTaskByUsername(
  username: string,
  universeId: mongoose.Types.ObjectId,
  status: TaskStatus = PENDING_TASK_STATUS
) {
  const NewPlayerTaskModel = getTaskModel<NewPlayerTaskType>()
  return NewPlayerTaskModel.findOne({
    type: NEW_PLAYER_TASK_TYPE,
    'data.username': username,
    universeId: universeId.toString(),
    status
  }).exec()
}

async function findTaskById<Type extends TaskType>(taskId: mongoose.Types.ObjectId) {
  const NewPlayerTaskModel = getTaskModel<Type>()
  return NewPlayerTaskModel.findById(taskId).exec()
}

// Serialize a tail edit with completion of the pending start, even if a rejection
// finds no next item and only writes the task. Never change its payload or status.
function lockPendingResearchStart(universeId: string, playerId: string) {
  return getTaskModel<StartResearchTaskType>().findOneAndUpdate(
    {
      universeId,
      status: PENDING_TASK_STATUS,
      type: START_RESEARCH_TASK_TYPE,
      fromQueue: true,
      'data.playerId': playerId
    },
    { $inc: { __v: 1 } }
  )
}

function lockPendingBuildStart(
  universeId: string,
  playerId: string,
  planetId: string,
  unitIds: string[]
) {
  return getTaskModel<StartBuildUnitsTaskType>().findOneAndUpdate(
    {
      universeId,
      status: PENDING_TASK_STATUS,
      type: START_BUILD_UNITS_TASK_TYPE,
      fromQueue: true,
      'data.playerId': playerId,
      'data.planetId': planetId,
      'data.build.unitId': { $in: unitIds }
    },
    { $inc: { __v: 1 } }
  )
}

const taskRepository = {
  lockPendingResearchStart,
  lockPendingBuildStart,
  findTaskById,
  createPlayerTask: saveTask<NewPlayerTaskType>,
  createStartFleetTask: saveTask<StartFleetTaskType>,
  createStartResearchTask: saveTask<StartResearchTaskType>,
  createStartBuildUnitsTask: saveTask<StartBuildUnitsTaskType>,
  getNextPendingSecond,
  getPendingTasks,
  getPendingTasksByType,
  updatePendingTaskStatus,
  findNewPlayerTaskByUsername
}

export default taskRepository
