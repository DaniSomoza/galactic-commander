import { recordTask } from '../../infrastructure/metrics/engineMetrics'
import { countFailure } from '../../infrastructure/metrics/engineStats'
import { ITaskDocument, ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { TaskType, ERROR_TASK_STATUS, PROCESSED_TASK_STATUS } from '../../domain/types/ITask'
import { failureContext, logger, taskContext } from '../../infrastructure/logging/engineLogger'
import GameEngineError from '../../domain/errors/GameEngineError'
import { TASK_HANDLER } from './taskRegistry'

export type Transaction = <T>(work: () => Promise<T>) => Promise<T>
class TaskAlreadyProcessedError extends Error {}

export function recordTaskFailure(
  context: ReturnType<typeof taskContext>,
  error: unknown,
  stage: string,
  durationMs: number,
  attempts: number
) {
  recordTask(context.taskType, 'failed', context.lagMs, durationMs, attempts)
  const failure = failureContext(error)
  countFailure(context.taskId, context.taskType, failure.errorClass)
  logger.error({
    ...context,
    ...failure,
    event: 'task_failed',
    stage,
    durationMs,
    attempts
  })
}

function recordRejection(
  context: ReturnType<typeof taskContext>,
  errorCode: ITaskDocument['errorCode'],
  durationMs: number,
  attempts: number
) {
  recordTask(context.taskType, 'rejected', context.lagMs, durationMs, attempts)
  logger.warn({ ...context, event: 'task_rejected', errorCode, durationMs, attempts })
}

export default async function executeTask<T extends TaskType>(
  task: ITaskTypeDocument<T>,
  second: number,
  transact: Transaction,
  batch: ITaskDocument[],
  invalid?: GameEngineError
) {
  const started = Date.now()
  const context = taskContext(task, second)
  let stage = 'handler'
  let attempts = 0
  async function complete(error?: GameEngineError) {
    stage = 'status'
    const updated = await taskRepository.updatePendingTaskStatus(task._id, {
      status: error ? ERROR_TASK_STATUS : PROCESSED_TASK_STATUS,
      processedAt: second,
      processingDuration: Date.now() - started,
      errorCode: error?.code ?? null,
      errorDetails: error?.message ?? null,
      result: error ? undefined : task.result
    })
    if (!updated) {
      throw new TaskAlreadyProcessedError()
    }
    stage = 'commit'
  }
  // Log a result only after the driver confirms the commit, never from a retried callback.
  try {
    let rejection = invalid
    if (!rejection) {
      try {
        const saved = await transact(async () => {
          stage = 'handler'
          attempts++
          const handler = TASK_HANDLER[task.type].handler
          if (!handler) {
            throw new Error('Fleet arrivals must run together')
          }
          const changes = await handler(task, second)
          await complete()
          return changes
        })
        recordTask(task.type, 'processed', context.lagMs, Date.now() - started, attempts)
        logger.info({
          ...context,
          event: 'task_processed',
          durationMs: Date.now() - started,
          attempts
        })
        return saved ?? []
      } catch (error) {
        if (!(error instanceof GameEngineError) || stage !== 'handler') {
          throw error
        }
        rejection = error
      }
    }
    const reason = rejection
    stage = 'onError'
    const rejectedItems = await transact(async () => {
      // A malformed payload must never reach an error handler either.
      const items = invalid
        ? undefined
        : await TASK_HANDLER[task.type].onError?.(task, reason, second, batch)
      await complete(reason)
      return items ?? []
    })
    recordRejection(context, reason.code, Date.now() - started, attempts)
    for (const item of rejectedItems) {
      recordRejection(taskContext(item, second), item.errorCode, item.processingDuration ?? 0, 1)
    }
  } catch (error) {
    if (error instanceof TaskAlreadyProcessedError) {
      recordTask(task.type, 'skipped', context.lagMs, Date.now() - started, attempts)
      logger.warn({ ...context, event: 'task_skipped' })
    } else {
      recordTaskFailure(context, error, stage, Date.now() - started, attempts)
      throw error
    }
  }
  return []
}
