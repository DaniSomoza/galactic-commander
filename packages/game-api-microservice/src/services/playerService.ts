import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import raceRepository from 'game-engine/dist/infrastructure/mongodb/repositories/raceRepository'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import { PlayerData, createPlayerResponseType, getPlayerResponseType } from '../types/Player'
import { NEW_PLAYER_TASK_TYPE } from '../types/Task'
import cleanTaskFields from '../utils/cleanTaskFields'
import cleanPlayerFields from '../utils/cleanPlayerFields'

async function createPlayer({
  username,
  email,
  isActivated,
  raceName,
  universeName
}: PlayerData): Promise<createPlayerResponseType> {
  if (!isActivated) {
    throw new ConflictError('user is not activated', { username })
  }

  const raceData = await raceRepository.findRaceByName(raceName)

  if (!raceData) {
    throw new NotFoundError('invalid race', { raceName })
  }

  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await playerRepository.findPlayerByUsername(username, universeId)
  const duplicatedPlayerTask = await taskRepository.findNewPlayerTaskByUsername(
    username,
    universe._id
  )

  if (player || duplicatedPlayerTask) {
    throw new ConflictError('player already created', { username })
  }

  const newPlayerTask = createTask({
    type: NEW_PLAYER_TASK_TYPE,
    universeId,

    data: {
      username,
      email,
      raceId: raceData._id.toString()
    }
  })

  const task = await taskRepository.createPlayerTask(newPlayerTask)

  return { task: cleanTaskFields(task) }
}

async function getPlayer(username: string, universeName: string): Promise<getPlayerResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  // Check before loading state. If a start commits during the read, the client
  // will refresh once more rather than keeping an intermediate snapshot.
  const owner = await playerRepository.existsByUsername(username, universeId)
  const pendingQueueWork =
    !!owner && !!(await taskRepository.hasPendingQueueWork(universeId, owner._id.toString()))
  const player = owner && (await playerRepository.findPlayerById(owner._id.toString()))

  if (!player) {
    // TODO: create enum or const for the errors NO_PLAYER_FOUND_ERROR
    throw new NotFoundError('no player present in this universe', { username, universeName })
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
