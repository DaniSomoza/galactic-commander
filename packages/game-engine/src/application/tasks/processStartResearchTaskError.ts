import { nextResearch } from './continueQueue'
import GameEngineError from '../../domain/errors/GameEngineError'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { StartResearchTaskType } from '../../domain/types/ITask'

// When a research can not start because the player has no resources, the next research of the
// player research queue is scheduled (in the same transaction that stores the task error)
async function processStartResearchTaskError(
  task: ITaskTypeDocument<StartResearchTaskType>,
  error: GameEngineError,
  second: number
) {
  if (error.code !== 'NO_RESOURCES_AVAILABLE') {
    return
  }

  const player = await playerRepository.findForResearch(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    return
  }

  const next = nextResearch(player, second, task)
  if (!next) {
    return
  }
  await player.save()
  return taskRepository.createStartResearchTask(next)
}

export default processStartResearchTaskError
