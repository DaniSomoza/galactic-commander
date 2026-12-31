import { canCheckQueue, findNextStart, nextResearch } from './continueQueue'
import planResearch from '../../domain/research/planResearch'
import GameEngineError, { GameErrorCode } from '../../domain/errors/GameEngineError'
import { ITaskDocument, ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { StartResearchTaskType } from '../../domain/types/ITask'

// errors that continue with the next research of the queue
const CONTINUE_RESEARCH_QUEUE_ERRORS: GameErrorCode[] = [
  'NO_RESOURCES_AVAILABLE',
  'INVALID_RESEARCH_DURATION'
]

// When a research can not start because the player has no resources, the next research of the
// queue that can start is scheduled (in the same transaction that stores the task errors)
async function processStartResearchTaskError(
  task: ITaskTypeDocument<StartResearchTaskType>,
  error: GameEngineError,
  second: number,
  batch: ITaskDocument[]
) {
  const restore =
    error.code === 'PLAYER_ALREADY_RESEARCHING' && (task.fromQueue ?? !!task.parentTaskId)
  if (!restore && !CONTINUE_RESEARCH_QUEUE_ERRORS.includes(error.code)) {
    return
  }

  const player = await playerRepository.findForResearch(task.data.playerId)

  if (!player) {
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

  const { next, rejected } = canCheckQueue(task, batch)
    ? findNextStart(task, second, {
        takeNext: (parent) => nextResearch(player, second, parent),
        checkStart: ({ researchId }) => planResearch(player, researchId, second),
        continueErrors: CONTINUE_RESEARCH_QUEUE_ERRORS
      })
    : { next: nextResearch(player, second, task), rejected: [] }

  await player.save()
  await taskRepository.saveRejectedTasks(rejected)
  if (next) {
    await taskRepository.createStartResearchTask(next)
  }
  return rejected
}

export default processStartResearchTaskError
