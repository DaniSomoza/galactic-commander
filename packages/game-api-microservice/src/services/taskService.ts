import mongoose from 'mongoose'

import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import { NEW_PLAYER_TASK_TYPE, FINISH_FLEET_TASK_TYPE } from 'game-engine/dist/domain/types/ITask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getTaskResponseType } from '../types/Task'
import cleanTaskFields from '../utils/cleanTaskFields'

async function getTask(username: string, taskId: string): Promise<getTaskResponseType> {
  const task = await taskRepository.findTaskById(new mongoose.Types.ObjectId(taskId))

  if (!task) {
    throw new NotFoundError('invalid task', { taskId })
  }

  let authorized = false
  if (task.type === NEW_PLAYER_TASK_TYPE) {
    authorized = 'username' in task.data && task.data.username === username
  } else {
    const player = await playerRepository.findPlayerByUsername(username, task.universeId)
    if (player && task.type === FINISH_FLEET_TASK_TYPE) {
      // The client polls after settlement too, when the fleet may already have landed.
      authorized =
        'fleetId' in task.data &&
        mongoose.isObjectIdOrHexString(task.data.fleetId) &&
        !!(await fleetRepository.ownsFleet(String(player._id), task.data.fleetId))
    } else if (player) {
      authorized = 'playerId' in task.data && task.data.playerId === String(player._id)
    }
  }

  // a task of another user returns the same error as a task that does not exist,
  // so the tasks of the other players can not be discovered
  if (!authorized) {
    throw new NotFoundError('invalid task', { taskId })
  }

  return { task: cleanTaskFields(task) }
}

const taskService = {
  getTask
}

export default taskService
