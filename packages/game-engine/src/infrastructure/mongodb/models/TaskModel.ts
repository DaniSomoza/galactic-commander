import { schemas } from '../../../domain/tasks/taskValidation'
import mongoose, { Schema, Model, Types, Document } from 'mongoose'

import { ITask, TaskType } from '../../../domain/types/ITask'

const TaskSchema: Schema = new Schema(
  {
    type: { type: String, enum: Object.keys(schemas), required: true },
    status: { type: String, required: true, enum: ['PENDING', 'PROCESSED', 'ERROR', 'CANCELLED'] },
    schemaVersion: { type: Number, enum: [1], default: 1 },
    correlationId: String,
    fromQueue: Boolean,
    parentTaskId: String,
    playerId: String,
    flight: Schema.Types.Mixed,
    result: Schema.Types.Mixed,
    errorCode: String,
    data: { type: Schema.Types.Mixed, required: true },
    isCancellable: { type: Boolean, required: true },
    executeTaskAt: { type: Number, required: false },
    processedAt: { type: Number, required: false },
    processingDuration: { type: Number, required: false },
    history: [
      new Schema(
        {
          taskStatus: { type: String, required: true },
          updatedAt: { type: Number, required: true }
        },
        { _id: false }
      )
    ],
    errorDetails: { type: String, required: false }
  },
  {
    timestamps: true
  }
)

TaskSchema.index({ correlationId: 1 })
// pending tasks of the engine loop (taskRepository.getPendingTasks and getPendingTasksByType)
TaskSchema.index({ status: 1, executeTaskAt: 1 })
TaskSchema.index({ status: 1, type: 1, executeTaskAt: 1 })

// task log of a player (taskRepository.findPlayerTasks)
TaskSchema.index({ playerId: 1, status: 1, processedAt: -1 })

export interface ITaskDocument extends ITask<TaskType>, Document {
  _id: Types.ObjectId
  createdAt: Date
}
export interface ITaskTypeDocument<Type extends TaskType> extends ITask<Type>, Document {
  _id: Types.ObjectId
  createdAt: Date
}

export default function getTaskModel<Type extends TaskType>() {
  const TaskModel: Model<ITaskTypeDocument<Type>> = mongoose.model<ITaskTypeDocument<Type>>(
    'Task',
    TaskSchema
  )
  return TaskModel
}
