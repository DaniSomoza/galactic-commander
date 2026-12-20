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
  const restore =
    error.code === 'PLAYER_ALREADY_RESEARCHING' && (task.fromQueue ?? !!task.parentTaskId)
  if (
    !restore &&
    error.code !== 'NO_RESOURCES_AVAILABLE' &&
    error.code !== 'INVALID_RESEARCH_DURATION'
  ) {
    return
  }

  const player = await playerRepository.findForResearch(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    return
  }

  if (restore) {
    const research = player.race.researches.find(
      (item) => item._id.toString() === task.data.researchId
    )
    if (research) {
      player.researches.queue.unshift(research.name)
      await player.save()
    }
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
