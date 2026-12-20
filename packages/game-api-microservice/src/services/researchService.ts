import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import { UPDATE_RESEARCH_QUEUE } from 'game-engine/dist/domain/types/ITask'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import createStartResearchTask from 'game-engine/dist/application/tasks/factories/createStartResearchTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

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

  const task = createTask({
    type: UPDATE_RESEARCH_QUEUE,
    universeId,
    data: { playerId: player._id.toString(), queue: researchQueue }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

const researchService = {
  startResearch,
  updateResearchQueue
}

export default researchService
