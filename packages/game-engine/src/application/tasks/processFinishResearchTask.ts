import addTaskResult from './addTaskResult'
import { nextResearch } from './continueQueue'
import { IPoint } from '../../domain/types/IPoint'
import { FinishResearchTaskType } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import PointModel from '../../infrastructure/mongodb/models/PointModel'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import upgradeBonus from '../../domain/bonus/upgradeBonus'
import hasBonus from '../../domain/shared/hasBonus'

async function processFinishResearchTask(
  task: ITaskTypeDocument<FinishResearchTaskType>,
  second: number
) {
  // get all the required data from DB
  const player = await playerRepository.findForResearch(task.data.playerId)

  if (!player) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  const research = player.race.researches.find(
    (research) => research._id.toString() === task.data.researchId
  )

  if (
    !research ||
    player.researches.activeResearch?.taskId !== task._id.toString() ||
    !player.researches.activeResearch.research?._id.equals(research._id)
  ) {
    throw new GameEngineError('INVALID_RESEARCH')
  }

  const playerResearch = player.researches.researched.find(
    (playerResearch) => playerResearch.research.name === research.name
  )

  const isFirstLevel = !playerResearch

  const newLevel = isFirstLevel ? 1 : playerResearch.level + 1

  addTaskResult(task, { level: newLevel })

  // upgrade player researches
  if (isFirstLevel) {
    player.researches.researched.push({
      research,
      level: 1
    })
  } else {
    playerResearch.level = newLevel
  }

  // upgrade player bonus if present in the research
  const hasBonusToUpdate = hasBonus(research.bonus)

  if (hasBonusToUpdate) {
    const PlayerBonus = player.perks.find((perk) => perk.sourceId === task.data.researchId)

    if (PlayerBonus) {
      PlayerBonus.bonus = upgradeBonus(research.bonus, newLevel)
    } else {
      player.perks.push({
        bonus: research.bonus,
        sourceId: task.data.researchId,
        sourceName: research.name,
        type: 'Research'
      })
    }
  }

  // TODO: intergalacticTravel check?
  const point: IPoint = {
    playerId: player._id.toString(),
    taskId: task._id.toString(),
    points: task.data.researchResourceCost,
    sourceId: task.data.researchId,
    sourceName: research.name,
    type: 'Research',
    second
  }

  const points = new PointModel(point)

  player.researches.activeResearch = undefined

  // check player research queue
  const next = nextResearch(player, second, task)
  await player.save()
  await points.save()
  return next ? [await taskRepository.createStartResearchTask(next)] : []
}

export default processFinishResearchTask
