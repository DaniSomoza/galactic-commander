import mongoose, { Schema, Model, Types, Document } from 'mongoose'

import { ITask, TaskType } from '../types/ITask'

const TaskSchema: Schema = new Schema(
  {
    type: { type: String, required: true },
    universeId: { type: String, required: true },
    status: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    isCancellable: { type: Schema.Types.Mixed, required: true },

    executeTaskAt: { type: Number, required: false },
    processedAt: { type: Number, required: false },
    processingDuration: { type: Number, required: false },

    history: [{ type: Schema.Types.Mixed, required: true }],

    errorDetails: { type: String, required: false }
  },
  {
    timestamps: true
  }
)

// pending tasks of the engine loop (taskRepository.getPendingTasks and getPendingTasksByType)
TaskSchema.index({ universeId: 1, status: 1, executeTaskAt: 1 })
TaskSchema.index({ universeId: 1, status: 1, type: 1, executeTaskAt: 1 })

export interface ITaskDocument extends ITask<TaskType>, Document {
  _id: Types.ObjectId
}
export interface ITaskTypeDocument<Type extends TaskType> extends ITask<Type>, Document {
  _id: Types.ObjectId
}

export default function getTaskModel<Type extends TaskType>() {
  const TaskModel: Model<ITaskTypeDocument<Type>> = mongoose.model<ITaskTypeDocument<Type>>(
    'Task',
    TaskSchema
  )
  return TaskModel
}
