import mongoose from 'mongoose'

import getTaskModel, { ITaskDocument } from '../models/TaskModel'
import {
  CANCELLED_TASK_STATUS,
  ERROR_TASK_STATUS,
  ITask,
  UPDATE_RESEARCH_QUEUE,
  UPDATE_BUILD_UNITS_QUEUE,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  START_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE,
  StartBuildUnitsTaskType,
  StartFleetTaskType,
  StartResearchTaskType,
  TaskStatus,
  TaskType
} from '../../../domain/types/ITask'

// Null sorts first in MongoDB. Immediate tasks belong to the last processed second.
async function getNextPendingSecond(cutoff: number, lastProcessedTime: number) {
  const first = await getTaskModel()
    .findOne({
      status: PENDING_TASK_STATUS,
      $or: [{ executeTaskAt: { $lte: cutoff } }, { executeTaskAt: null }]
    })
    .sort({ executeTaskAt: 1 })
    .select('executeTaskAt')
    .lean()
    .exec()

  return first ? (first.executeTaskAt ?? lastProcessedTime) : null
}

async function getPendingTasks(second: number) {
  const taskModel = getTaskModel<TaskType>()
  return taskModel
    .find({
      status: PENDING_TASK_STATUS,
      $or: [{ executeTaskAt: { $lte: second } }, { executeTaskAt: null }]
    })
    .sort({ _id: 1 })
    .exec()
}

async function getPendingTasksByType(second: number, type: TaskType) {
  const taskModel = getTaskModel<TaskType>()
  return taskModel
    .find({
      status: PENDING_TASK_STATUS,
      type,
      $or: [{ executeTaskAt: { $lte: second } }, { executeTaskAt: null }]
    })
    .sort({ _id: 1 })
    .exec()
}

// Tasks of a batch that no earlier cycle has processed or cancelled, in a stable order.
async function findPendingByIds(ids: mongoose.Types.ObjectId[]) {
  return getTaskModel<TaskType>()
    .find({ _id: { $in: ids }, status: PENDING_TASK_STATUS })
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
  result?: ITask<TaskType>['result']
}

// Stores the result of a task only if it is still pending (a task is never processed twice).
// Returns false if the task was already processed or cancelled.
async function updatePendingTaskStatus(
  taskId: mongoose.Types.ObjectId,
  { status, errorDetails, errorCode, processedAt, processingDuration, result }: ProcessedTaskUpdate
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
          isCancellable: false,
          ...(result ? { result } : {})
        },
        $push: { history: { taskStatus: status, updatedAt: new Date().getTime() } }
      }
    )
    .exec()

  return matchedCount === 1
}

// Returns false if the task was already processed or cancelled.
async function cancelPendingTask(taskId: string, processedAt: number) {
  const { matchedCount } = await getTaskModel<TaskType>()
    .updateOne(
      { _id: taskId, status: PENDING_TASK_STATUS },
      {
        $set: { status: CANCELLED_TASK_STATUS, processedAt, isCancellable: false },
        $push: { history: { taskStatus: CANCELLED_TASK_STATUS, updatedAt: Date.now() } }
      }
    )
    .exec()

  return matchedCount === 1
}

async function saveTask<T extends TaskType>(task: ITask<T>) {
  const Task = getTaskModel<T>()
  return new Task(task).save()
}

// Queue items that the engine rejected before they were pending tasks.
async function saveRejectedTasks(tasks: ITaskDocument[]) {
  if (tasks.length) {
    await getTaskModel<TaskType>().insertMany(tasks)
  }
}

// The last one with this status.
async function findNewPlayerTaskByUsername(
  username: string,
  status: TaskStatus = PENDING_TASK_STATUS
) {
  const NewPlayerTaskModel = getTaskModel<NewPlayerTaskType>()
  return NewPlayerTaskModel.findOne({
    type: NEW_PLAYER_TASK_TYPE,
    'data.username': username,
    status
  })
    .sort({ _id: -1 })
    .exec()
}

async function findTaskById<Type extends TaskType>(taskId: mongoose.Types.ObjectId) {
  const NewPlayerTaskModel = getTaskModel<Type>()
  return NewPlayerTaskModel.findById(taskId).exec()
}

function hasPendingQueueWork(playerId: string) {
  return getTaskModel().exists({
    status: PENDING_TASK_STATUS,
    'data.playerId': playerId,
    $or: [
      { type: { $in: [UPDATE_RESEARCH_QUEUE, UPDATE_BUILD_UNITS_QUEUE] } },
      { type: { $in: [START_RESEARCH_TASK_TYPE, START_BUILD_UNITS_TASK_TYPE] }, fromQueue: true }
    ]
  })
}

type PlayerTasksFilter = {
  statuses: TaskStatus[]
  types?: TaskType[]
  from?: number
  to?: number
}

// The last executed tasks go first. The pending ones have no execution yet: the next goes first.
async function findPlayerTasks(
  playerId: string,
  { statuses, types, from, to }: PlayerTasksFilter,
  { skip, limit }: { skip: number; limit: number }
) {
  const isPending = statuses.includes(PENDING_TASK_STATUS)
  const date = isPending ? 'executeTaskAt' : 'processedAt'
  const direction = isPending ? 1 : -1
  const filter = {
    playerId,
    status: { $in: statuses },
    ...(types ? { type: { $in: types } } : {}),
    ...(from === undefined && to === undefined
      ? {}
      : {
          [date]: {
            ...(from === undefined ? {} : { $gte: from }),
            ...(to === undefined ? {} : { $lte: to })
          }
        })
  }
  const tasks = await getTaskModel<TaskType>()
    .find(filter)
    .sort({ [date]: direction, _id: direction })
    .skip(skip)
    .limit(limit)
    .exec()
  return { tasks, total: await getTaskModel().countDocuments(filter).exec() }
}

async function findPlayerTasksByIds(playerId: string, taskIds: string[]) {
  return getTaskModel<TaskType>()
    .find({ _id: { $in: taskIds }, playerId })
    .exec()
}

const taskRepository = {
  findPlayerTasks,
  findPlayerTasksByIds,
  saveTask,
  saveRejectedTasks,
  hasPendingQueueWork,
  findTaskById,
  createPlayerTask: saveTask<NewPlayerTaskType>,
  createStartFleetTask: saveTask<StartFleetTaskType>,
  createStartResearchTask: saveTask<StartResearchTaskType>,
  createStartBuildUnitsTask: saveTask<StartBuildUnitsTaskType>,
  getNextPendingSecond,
  getPendingTasks,
  getPendingTasksByType,
  findPendingByIds,
  updatePendingTaskStatus,
  cancelPendingTask,
  findNewPlayerTaskByUsername
}

export default taskRepository
