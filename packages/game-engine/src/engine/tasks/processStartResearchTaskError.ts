import { ITaskTypeDocument } from '../../models/TaskModel'
import playerRepository from '../../repositories/playerRepository'
import taskRepository from '../../repositories/taskRepository'
import { StartResearchTaskType } from '../../types/ITask'
import RESEARCH_ERRORS from '../errors/researchErrors'
import createStartResearchTask from './utils/createStartResearchTask'

// When a research can not start because the player has no resources, the next research of the
// player research queue is scheduled (in the same transaction that stores the task error)
async function processStartResearchTaskError(
  task: ITaskTypeDocument<StartResearchTaskType>,
  errorDetails: string
) {
  if (errorDetails !== RESEARCH_ERRORS.NO_RESOURCES_AVAILABLE) {
    return
  }

  const player = await playerRepository.findPlayerById(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    return
  }

  const nextResearchName = player.researches.queue.shift()
  const nextResearch = player.race.researches.find((research) => research.name === nextResearchName)

  if (!nextResearch) {
    return
  }

  const startResearchTask = createStartResearchTask(
    task.universeId,
    player._id.toString(),
    nextResearch._id.toString()
  )

  await player.save()
  return taskRepository.createStartResearchTask(startResearchTask)
}

export default processStartResearchTaskError
