import mongoose from 'mongoose'

import taskRepository from 'game-engine/dist/repositories/taskRepository'
import playerRepository from 'game-engine/dist/repositories/playerRepository'
import { ITaskDocument } from 'game-engine/dist/models/TaskModel'
import { NEW_PLAYER_TASK_TYPE, NewPlayerTaskData } from 'game-engine/dist/types/ITask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getTaskResponseType } from '../types/Task'
import cleanTaskFields from '../utils/cleanTaskFields'

async function getTask(username: string, taskId: string): Promise<getTaskResponseType> {
  const task = await taskRepository.findTaskById(new mongoose.Types.ObjectId(taskId))

  // a task of another user returns the same error as a task that does not exist,
  // so the tasks of the other players can not be discovered
  if (!task || !(await isTaskOwner(username, task))) {
    throw new NotFoundError('invalid task', { taskId })
  }

  return { task: cleanTaskFields(task) }
}

const taskService = {
  getTask
}

export default taskService

async function isTaskOwner(username: string, task: ITaskDocument): Promise<boolean> {
  // the new player tasks are created before the player exists
  if (task.type === NEW_PLAYER_TASK_TYPE) {
    return (task.data as NewPlayerTaskData).username === username
  }

  if (!('playerId' in task.data)) {
    return false
  }

  const player = await playerRepository.findPlayerByUsername(username, task.universeId)

  return !!player && player._id.toString() === task.data.playerId
}
