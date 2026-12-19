import mongoose from 'mongoose'

import getTaskModel from '../models/TaskModel'
import {
  ERROR_TASK_STATUS,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  StartBuildUnitsTaskType,
  StartFleetTaskType,
  StartResearchTaskType,
  TaskStatus,
  TaskType
} from '../types/ITask'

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
  errorDetails: string | null
  processedAt: number
  processingDuration: number
}

// Stores the result of a task only if it is still pending (a task is never processed twice).
// Returns false if the task was already processed or cancelled.
async function updatePendingTaskStatus(
  taskId: mongoose.Types.ObjectId,
  { status, errorDetails, processedAt, processingDuration }: ProcessedTaskUpdate
) {
  const taskModel = getTaskModel<TaskType>()
  const { matchedCount } = await taskModel
    .updateOne(
      { _id: taskId, status: PENDING_TASK_STATUS },
      {
        $set: { status, errorDetails, processedAt, processingDuration, isCancellable: false },
        $push: { history: { taskStatus: status, updatedAt: new Date().getTime() } }
      }
    )
    .exec()

  return matchedCount === 1
}

async function createPlayerTask(taskData: ITask<NewPlayerTaskType>) {
  const NewPlayerTaskModel = getTaskModel<NewPlayerTaskType>()
  const newPlayerTask = new NewPlayerTaskModel(taskData)
  return newPlayerTask.save()
}

async function createStartResearchTask(taskData: ITask<StartResearchTaskType>) {
  const newStartResearchTaskModel = getTaskModel<StartResearchTaskType>()
  const newStartResearchTask = new newStartResearchTaskModel(taskData)
  return newStartResearchTask.save()
}

async function createStartBuildUnitsTask(taskData: ITask<StartBuildUnitsTaskType>) {
  const newStartBuildUnitsTaskModel = getTaskModel<StartBuildUnitsTaskType>()
  const newStartBuildUnitsTask = new newStartBuildUnitsTaskModel(taskData)
  return newStartBuildUnitsTask.save()
}

async function createStartFleetTask(taskData: ITask<StartFleetTaskType>) {
  const newFleetTaskModel = getTaskModel<StartFleetTaskType>()
  const newFleetTask = new newFleetTaskModel(taskData)
  return newFleetTask.save()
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

const taskRepository = {
  findTaskById,
  createPlayerTask,
  createStartFleetTask,
  createStartResearchTask,
  createStartBuildUnitsTask,
  getNextPendingSecond,
  getPendingTasks,
  getPendingTasksByType,
  updatePendingTaskStatus,
  findNewPlayerTaskByUsername
}

export default taskRepository
