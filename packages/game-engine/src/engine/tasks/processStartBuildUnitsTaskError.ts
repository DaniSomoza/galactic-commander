import { ITaskTypeDocument } from '../../models/TaskModel'
import playerRepository from '../../repositories/playerRepository'
import taskRepository from '../../repositories/taskRepository'
import { StartBuildUnitsTaskType } from '../../types/ITask'
import { IPlanet } from '../../types/IPlanet'
import { UnitTypes } from '../../types/IUnit'
import BUILD_UNITS_ERRORS from '../errors/buildUnitsErrors'
import getFirstUnitInTheBuildQueue from '../units/getFirstUnitInTheBuildQueue'
import getPlayerUnit from '../units/getPlayerUnit'
import createStartBuildUnitsTask from './utils/createStartBuildUnitsTask'

// errors that continue with the next units of the build queue
const CONTINUE_BUILD_QUEUE_ERRORS: string[] = [
  BUILD_UNITS_ERRORS.UNIT_NOT_AVAILABLE,
  BUILD_UNITS_ERRORS.INVALID_UNIT_AMOUNT,
  BUILD_UNITS_ERRORS.HERO_ALREADY_BUILD,
  BUILD_UNITS_ERRORS.NO_RESOURCES_AVAILABLE
]

const buildUnitsType: Record<UnitTypes, keyof IPlanet['unitBuild']> = {
  TROOP: 'troops',
  SPACESHIP: 'spaceships',
  DEFENSE: 'defenses'
}

// When the units can not be built (requirements, amount, hero or resources), the next units of
// the build queue of the planet are scheduled (in the same transaction that stores the task error)
async function processStartBuildUnitsTaskError(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  errorDetails: string
) {
  if (!CONTINUE_BUILD_QUEUE_ERRORS.includes(errorDetails)) {
    return
  }

  const player = await playerRepository.findPlayerById(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    return
  }

  const planet = player.planets.colonies.find(
    (playerColony) => playerColony._id.toString() === task.data.planetId
  )

  if (!planet) {
    return
  }

  const unit = getPlayerUnit(player, task.data.build.unitId, planet)

  if (!unit) {
    return
  }

  const nextBuildUnits = planet.unitBuild[buildUnitsType[unit.type]].queue.shift()
  const nextUnitInTheQueue = getFirstUnitInTheBuildQueue(player, planet, nextBuildUnits)

  if (!nextUnitInTheQueue || !nextBuildUnits) {
    return
  }

  const buildUnitsTask = createStartBuildUnitsTask(
    task.universeId,
    player._id.toString(),
    planet._id.toString(),
    nextUnitInTheQueue._id.toString(),
    nextBuildUnits.amount
  )

  await planet.save()
  return taskRepository.createStartBuildUnitsTask(buildUnitsTask)
}

export default processStartBuildUnitsTaskError
