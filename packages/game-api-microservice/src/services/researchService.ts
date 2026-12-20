import runInTransaction from 'game-engine/dist/infrastructure/mongodb/runInTransaction'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import createStartResearchTask from 'game-engine/dist/application/tasks/factories/createStartResearchTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import cleanPlayerFields from '../utils/cleanPlayerFields'
import { startResearchResponseType, updateResearchQueueResponseType } from '../types/Research'
import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'

type ResearchData = {
  username: string
  researchName: string
  universeName: string
  executeTaskAt?: number
}

async function startResearch({
  username,
  researchName,
  universeName,
  executeTaskAt
}: ResearchData): Promise<startResearchResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await playerRepository.findPlayerByUsername(username, universeId)

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  const research = player.race.researches.find((research) => research.name === researchName)

  if (!research) {
    throw new NotFoundError('invalid research', { researchName })
  }

  checkExecuteTaskAt(executeTaskAt)

  const startResearchTask = createStartResearchTask(
    universeId,
    player._id.toString(),
    research._id.toString(),
    executeTaskAt
  )

  const newTask = await taskRepository.createStartResearchTask(startResearchTask)

  return { task: cleanTaskFields(newTask) }
}

type AddResearchToQueueData = {
  username: string
  researchQueue: string[]
  universeName: string
}

async function updateResearchQueue({
  username,
  researchQueue,
  universeName
}: AddResearchToQueueData): Promise<updateResearchQueueResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await runInTransaction(async () => {
    const player = await playerRepository.findPlayerByUsername(username, universeId)

    if (!player) {
      throw new NotFoundError('invalid player', { username, universeName })
    }

    const isValidQueue = researchQueue.every((researchName) =>
      player.race.researches.some((research) => research.name === researchName)
    )

    if (!isValidQueue) {
      throw new NotFoundError('invalid research queue', { researchQueue })
    }

    const playerId = player._id.toString()
    const slot = player.researches
    const pending = slot.activeResearch
      ? null
      : await taskRepository.lockPendingResearchStart(universeId, playerId)
    const [head, ...tail] = researchQueue
    const research = player.race.researches.find((item) => item.name === head)
    if (
      pending &&
      pending.data.researchId === research?._id.toString() &&
      tail.length === slot.queue.length &&
      tail.every((name, i) => name === slot.queue[i])
    ) {
      return player
    }
    if (!slot.activeResearch && !pending && research) {
      const start = createStartResearchTask(universeId, playerId, research._id.toString())
      await taskRepository.createStartResearchTask({ ...start, fromQueue: true })
      slot.queue = tail
    } else {
      slot.queue = researchQueue
    }
    // Force a write even when removing the head leaves the same stored queue.
    player.increment()
    await player.save()
    return player
  })
  const fleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())
  const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())

  return { player: cleanPlayerFields(player, fleets, playerUnits) }
}

const researchService = {
  startResearch,
  updateResearchQueue
}

export default researchService
