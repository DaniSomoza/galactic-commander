import { randomUUID } from 'node:crypto'
import { ITask, PENDING_TASK_STATUS, TaskData, TaskType } from '../../domain/types/ITask'
import { validateTask } from '../../domain/tasks/taskValidation'

export type ParentTask = { _id: { toString(): string }; correlationId?: string }

export function createTask<T extends TaskType>(input: {
  type: T
  universeId: string
  data: TaskData<NoInfer<T>>
  executeTaskAt?: number | null
  isCancellable?: boolean
  parent?: ParentTask
}): ITask<T> {
  const { type, universeId, data, executeTaskAt = null, isCancellable = false, parent } = input
  const parentTaskId = parent?._id.toString() ?? null
  const task: ITask<T> = {
    type,
    universeId,
    data,
    executeTaskAt,
    isCancellable,
    schemaVersion: 1,
    correlationId: parent?.correlationId ?? parentTaskId ?? randomUUID(),
    parentTaskId,
    status: PENDING_TASK_STATUS,
    processedAt: null,
    processingDuration: null,
    history: [{ taskStatus: PENDING_TASK_STATUS, updatedAt: Date.now() }],
    errorDetails: null,
    errorCode: null
  }
  const error = validateTask(task)
  // A malformed generated child is a programming/data failure. Never consume the parent.
  if (error) {
    throw new TypeError(error.code)
  }
  return task
}
