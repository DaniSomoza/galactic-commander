import mongoose from 'mongoose'

import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import { NEW_PLAYER_TASK_TYPE, NewPlayerTaskData } from 'game-engine/dist/domain/types/ITask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getTaskResponseType } from '../types/Task'
import cleanTaskFields from '../utils/cleanTaskFields'

async function getTask(username: string, taskId: string): Promise<getTaskResponseType> {
  const task = await taskRepository.findTaskById(new mongoose.Types.ObjectId(taskId))

  if (!task) {
    throw new NotFoundError('invalid task', { taskId })
  }

  const player = await playerRepository.findPlayerByUsername(username, task.universeId)

  const isPlayerTaskOwner =
    !!player && 'playerId' in task.data && task.data.playerId === player._id.toString()

  // the new player tasks are created before the player exists
  const isNewPlayerTaskOwner =
    task.type === NEW_PLAYER_TASK_TYPE && (task.data as NewPlayerTaskData).username === username

  // a task of another user returns the same error as a task that does not exist,
  // so the tasks of the other players can not be discovered
  if (!isPlayerTaskOwner && !isNewPlayerTaskOwner) {
    throw new NotFoundError('invalid task', { taskId })
  }

  return { task: cleanTaskFields(task) }
}

const taskService = {
  getTask
}

export default taskService
