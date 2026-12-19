import {
  ITask,
  FINISH_RESEARCH_TASK_TYPE,
  FinishResearchTaskType,
  PENDING_TASK_STATUS,
  StartResearchTaskType
} from '../../types/ITask'
import getTaskModel, { ITaskTypeDocument } from '../../models/TaskModel'
import playerRepository from '../../repositories/playerRepository'
import GameEngineError from '../errors/GameEngineError'
import RESEARCH_ERRORS from '../errors/researchErrors'
import getSecond from '../../helpers/getSecond'
import computedBonus from '../bonus/computedBonus'
import calculateResearchDuration from '../research/calculateResearchDuration'
import calculateResearchResourceCost from '../resources/calculateResearchResourceCost'

async function processStartResearchTask(
  task: ITaskTypeDocument<StartResearchTaskType>,
  second: number
) {
  // get all the required data from DB
  const player = await playerRepository.findPlayerById(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError(RESEARCH_ERRORS.INVALID_PLAYER)
  }

  if (player.researches.activeResearch) {
    throw new GameEngineError(RESEARCH_ERRORS.PLAYER_ALREADY_RESEARCHING)
  }

  const research = player.race.researches.find((research) =>
    research._id.equals(task.data.researchId)
  )

  if (!research) {
    throw new GameEngineError(RESEARCH_ERRORS.INVALID_RESEARCH)
  }

  const playerResearch = player.researches.researched.find(
    (playerResearch) => playerResearch.research.name === research.name
  )

  const level = playerResearch?.level || 0

  const researchResourceCost = calculateResearchResourceCost(research, level)

  const hasEnoughResources = player.planets.principal.resources >= researchResourceCost

  // the next research of the queue is started by the error handler (processStartResearchTaskError)
  if (!hasEnoughResources) {
    throw new GameEngineError(RESEARCH_ERRORS.NO_RESOURCES_AVAILABLE)
  }

  const researchBonus = computedBonus(player.perks, 'RESEARCH_BONUS')
  const researchDuration = calculateResearchDuration(research.initialTime, level, researchBonus)

  const executeTaskAt = getSecond(second + researchDuration)

  const principalPlanet = player.planets.principal

  principalPlanet.resources -= researchResourceCost

  // TODO: implement createBaseTask helper function
  const finishResearchTask: ITask<FinishResearchTaskType> = {
    type: FINISH_RESEARCH_TASK_TYPE,
    universeId: player.universeId,

    data: {
      playerId: player._id.toString(),
      researchId: task.data.researchId,
      researchDuration,
      researchResourceCost
    },

    status: PENDING_TASK_STATUS,
    isCancellable: true,

    executeTaskAt,

    processedAt: null,
    processingDuration: null,

    history: [
      {
        taskStatus: PENDING_TASK_STATUS,
        updatedAt: new Date().getTime()
      }
    ],

    errorDetails: null
  }

  const taskModel = getTaskModel<FinishResearchTaskType>()
  const newTask = new taskModel(finishResearchTask)

  const activeResearch = {
    research: research,
    level: level + 1,
    executeTaskAt,
    taskId: newTask._id.toString()
  }

  player.researches.activeResearch = activeResearch

  // sequential saves: the task is processed in a transaction (see processTasks)
  return [await newTask.save(), await principalPlanet.save(), await player.save()]
}

export default processStartResearchTask
