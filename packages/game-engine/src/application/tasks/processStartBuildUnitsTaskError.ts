import { buildUnitsType } from '../../domain/units/buildQueues'
import { nextBuild } from './continueQueue'
import GameEngineError, { GameErrorCode } from '../../domain/errors/GameEngineError'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { StartBuildUnitsTaskType } from '../../domain/types/ITask'
import getPlayerUnit from '../../domain/units/getPlayerUnit'

// errors that continue with the next units of the build queue
const CONTINUE_BUILD_QUEUE_ERRORS: GameErrorCode[] = [
  'UNIT_NOT_AVAILABLE',
  'INVALID_BUILD_DURATION',
  'INVALID_UNIT_AMOUNT',
  'HERO_ALREADY_BUILD',
  'NO_RESOURCES_AVAILABLE'
]

// When the units can not be built (requirements, amount, hero or resources), the next units of
// the build queue of the planet are scheduled (in the same transaction that stores the task error)
async function processStartBuildUnitsTaskError(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  error: GameEngineError,
  second: number
) {
  const restore =
    (task.fromQueue ?? !!task.parentTaskId) &&
    (error.code === 'ALREADY_BUILDING_TROOPS' ||
      error.code === 'ALREADY_BUILDING_SPACESHIPS' ||
      error.code === 'ALREADY_BUILDING_DEFENSES')
  if (!restore && !CONTINUE_BUILD_QUEUE_ERRORS.includes(error.code)) {
    return
  }

  const player = await playerRepository.findForBuild(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    return
  }

  const planet = player.planets.colonies.find(
    (playerColony) => playerColony._id.toString() === task.data.planetId
  )

  if (!planet || planet.ownerId !== task.data.playerId || planet.universeId !== task.universeId) {
    return
  }

  const unit = getPlayerUnit(player, task.data.build.unitId, planet)

  if (!unit) {
    return
  }

  if (restore) {
    planet.unitBuild[buildUnitsType[unit.type]].queue.unshift({
      unitName: unit.name,
      amount: task.data.build.amount
    })
    await planet.save()
    return
  }

  const next = nextBuild(player, planet, unit.type, second, task)
  if (!next) {
    return
  }
  await planet.save()
  return taskRepository.createStartBuildUnitsTask(next)
}

export default processStartBuildUnitsTaskError
