import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import {
  CANCEL_RESEARCH_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE,
  UPDATE_RESEARCH_QUEUE
} from 'game-engine/dist/domain/types/ITask'
import findPlayer from './findPlayer'
import findPlayerTask from './findPlayerTask'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import createStartResearchTask from 'game-engine/dist/application/tasks/factories/createStartResearchTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import {
  cancelResearchResponseType,
  startResearchResponseType,
  updateResearchQueueResponseType
} from '../types/Research'
import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'

type ResearchData = {
  username: string
  researchName: string
  executeTaskAt?: number
}

async function startResearch({
  username,
  researchName,
  executeTaskAt
}: ResearchData): Promise<startResearchResponseType> {
  const player = await findPlayer(username)

  const research = player.race.researches.find((research) => research.name === researchName)

  if (!research) {
    throw new NotFoundError('invalid research', { researchName })
  }

  checkExecuteTaskAt(executeTaskAt)

  const startResearchTask = createStartResearchTask(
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
}

async function updateResearchQueue({
  username,
  researchQueue
}: AddResearchToQueueData): Promise<updateResearchQueueResponseType> {
  const player = await findPlayer(username)

  const isValidQueue = researchQueue.every((researchName) =>
    player.race.researches.some((research) => research.name === researchName)
  )

  if (!isValidQueue) {
    throw new NotFoundError('invalid research queue', { researchQueue })
  }

  const task = createTask({
    type: UPDATE_RESEARCH_QUEUE,
    data: { playerId: player._id.toString(), queue: researchQueue }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

type CancelResearchData = { username: string; taskId: string }

// The game engine checks that the research is still active.
async function cancelResearch({
  username,
  taskId
}: CancelResearchData): Promise<cancelResearchResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()

  const finishTask = await findPlayerTask(playerId, taskId, FINISH_RESEARCH_TASK_TYPE)

  const task = createTask({
    type: CANCEL_RESEARCH_TASK_TYPE,
    data: { playerId, finishTaskId: finishTask._id.toString() }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

const researchService = {
  startResearch,
  updateResearchQueue,
  cancelResearch
}

export default researchService
