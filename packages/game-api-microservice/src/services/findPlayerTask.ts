import { Types } from 'mongoose'

import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import type { TaskType } from 'game-engine/dist/domain/types/ITask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

// A task of another player returns the same error as a task that does not exist.
async function findPlayerTask<Type extends TaskType>(playerId: string, taskId: string, type: Type) {
  const task = await taskRepository.findTaskById<Type>(new Types.ObjectId(taskId))

  if (task?.type !== type || !('playerId' in task.data) || task.data.playerId !== playerId) {
    throw new NotFoundError('invalid task', { taskId })
  }

  return task
}

export default findPlayerTask
