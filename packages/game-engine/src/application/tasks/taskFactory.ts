import { randomUUID } from 'node:crypto'
import {
  ITask,
  PENDING_TASK_STATUS,
  TaskData,
  TaskFlight,
  TaskResult,
  TaskType
} from '../../domain/types/ITask'
import { validateTask } from '../../domain/tasks/taskValidation'

export type ParentTask = {
  _id: { toString(): string }
  correlationId?: string
  result?: TaskResult
}

export function createTask<T extends TaskType>(input: {
  type: T
  data: TaskData<NoInfer<T>>
  executeTaskAt?: number | null
  isCancellable?: boolean
  parent?: ParentTask
  flight?: TaskFlight
  // Only for the types without a player in their data
  playerId?: string
}): ITask<T> {
  const { type, data, executeTaskAt = null, isCancellable = false, parent, flight } = input
  const parentTaskId = parent?._id.toString() ?? null
  const task: ITask<T> = {
    type,
    data,
    playerId: input.playerId ?? ('playerId' in data ? data.playerId : undefined),
    flight,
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
