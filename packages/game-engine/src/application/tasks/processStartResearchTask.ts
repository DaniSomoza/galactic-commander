import planResearch from '../../domain/research/planResearch'
import { createTask } from './taskFactory'
import {
  FINISH_RESEARCH_TASK_TYPE,
  FinishResearchTaskType,
  StartResearchTaskType
} from '../../domain/types/ITask'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import GameEngineError from '../../domain/errors/GameEngineError'

async function processStartResearchTask(
  task: ITaskTypeDocument<StartResearchTaskType>,
  second: number
) {
  // get all the required data from DB
  const player = await playerRepository.findForResearch(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  if (
    player.planets.principal?.ownerId !== task.data.playerId ||
    player.planets.principal.universeId !== task.universeId
  ) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }
  const { research, level, researchResourceCost, researchDuration, executeTaskAt } = planResearch(
    player,
    task.data.researchId,
    second
  )
  const principalPlanet = player.planets.principal

  principalPlanet.resources -= researchResourceCost

  const finishResearchTask = createTask({
    type: FINISH_RESEARCH_TASK_TYPE,
    universeId: player.universeId,

    data: {
      playerId: player._id.toString(),
      researchId: task.data.researchId,
      researchDuration,
      researchResourceCost
    },

    parent: task,
    isCancellable: true,
    executeTaskAt
  })

  const taskModel = getTaskModel<FinishResearchTaskType>()
  const newTask = new taskModel(finishResearchTask)

  const activeResearch = {
    research: research,
    level,
    executeTaskAt,
    taskId: newTask._id.toString()
  }

  player.researches.activeResearch = activeResearch

  // sequential saves: the task is processed in a transaction (see processTasks)
  await newTask.save()
  await principalPlanet.save()
  await player.save()
  return [newTask]
}

export default processStartResearchTask
