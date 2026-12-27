import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import raceRepository from 'game-engine/dist/infrastructure/mongodb/repositories/raceRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import { PlayerData, createPlayerResponseType, getPlayerResponseType } from '../types/Player'
import { ERROR_TASK_STATUS, NEW_PLAYER_TASK_TYPE } from '../types/Task'
import cleanTaskFields from '../utils/cleanTaskFields'
import cleanPlayerFields from '../utils/cleanPlayerFields'

async function createPlayer({
  username,
  email,
  isActivated,
  raceName
}: PlayerData): Promise<createPlayerResponseType> {
  if (!isActivated) {
    throw new ConflictError('user is not activated', { username })
  }

  const raceData = await raceRepository.findRaceByName(raceName)

  if (!raceData) {
    throw new NotFoundError('invalid race', { raceName })
  }

  if (raceData.isAvailable === false) {
    throw new BadRequestError('race not available', { raceName })
  }

  const player = await playerRepository.findPlayerByUsername(username)
  const duplicatedPlayerTask = await taskRepository.findNewPlayerTaskByUsername(username)

  if (player || duplicatedPlayerTask) {
    throw new ConflictError('player already created', { username })
  }

  const newPlayerTask = createTask({
    type: NEW_PLAYER_TASK_TYPE,
    data: {
      username,
      email,
      raceId: raceData._id.toString()
    }
  })

  const task = await taskRepository.createPlayerTask(newPlayerTask)

  return { task: cleanTaskFields(task) }
}

async function getPlayer(username: string): Promise<getPlayerResponseType> {
  // Check before loading state. If a start commits during the read, the client
  // will refresh once more rather than keeping an intermediate snapshot.
  const owner = await playerRepository.existsByUsername(username)
  const pendingQueueWork =
    !!owner && !!(await taskRepository.hasPendingQueueWork(owner._id.toString()))
  const player = owner && (await playerRepository.findPlayerById(owner._id.toString()))

  if (!player) {
    // TODO: create enum or const for the errors NO_PLAYER_FOUND_ERROR
    // the pending order of the player, or the last failed one, to track it after a page reload
    const task =
      (await taskRepository.findNewPlayerTaskByUsername(username)) ??
      (await taskRepository.findNewPlayerTaskByUsername(username, ERROR_TASK_STATUS))
    throw new NotFoundError('player not found', { username, taskId: task?._id.toString() })
  }

  // TODO: add future pending tasks to tack them in the frontend

  const fleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())
  const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())

  return { pendingQueueWork, player: cleanPlayerFields(player, fleets, playerUnits) }
}

const playerService = {
  createPlayer,
  getPlayer
}

export default playerService
