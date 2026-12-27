import pino from 'pino'
import { TaskType } from '../../domain/types/ITask'
import { ITaskDocument } from '../mongodb/models/TaskModel'

// Only emit allowlisted metadata. MongoDB errors may contain queries or credentials.
export const logger = pino({
  name: 'game-engine',
  level: process.env.ENGINE_LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info')
})

export function taskContext(task: ITaskDocument, second: number) {
  const taskId = task._id.toString()
  return {
    taskId,
    taskType: task.type as TaskType,
    correlationId: task.correlationId ?? taskId,
    parentTaskId: task.parentTaskId ?? null,
    simulationSecond: second,
    lagMs: Math.max(0, Date.now() - second)
  }
}

export function failureContext(error: unknown) {
  return {
    errorClass: error instanceof Error ? error.name : 'UnknownError',
    driverCode:
      typeof error === 'object' && error && 'code' in error && typeof error.code === 'number'
        ? error.code
        : undefined,
    location:
      error instanceof Error
        ? error.stack
            ?.split('\n')
            .find((line) => line.startsWith('    at ') && !line.includes('node_modules'))
            ?.trim()
        : undefined
  }
}
