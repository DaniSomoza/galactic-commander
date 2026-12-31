import { buildUnitsType } from '../../domain/units/buildQueues'
import { canCheckQueue, findNextStart, nextBuild } from './continueQueue'
import GameEngineError, { GameErrorCode } from '../../domain/errors/GameEngineError'
import { ITaskDocument, ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { IPlayerDocument } from '../../infrastructure/mongodb/models/PlayerModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { UnitTypes } from '../../domain/types/IUnit'
import { StartBuildUnitsTaskType } from '../../domain/types/ITask'
import planBuild from '../../domain/units/planBuild'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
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
// the queue that can be built are scheduled (in the same transaction that stores the task errors)
async function processStartBuildUnitsTaskError(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  error: GameEngineError,
  second: number,
  batch: ITaskDocument[]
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

  if (!player) {
    return
  }

  const planet = player.planets.colonies.find(
    (playerColony) => playerColony._id.toString() === task.data.planetId
  )

  if (!planet || planet.ownerId !== task.data.playerId) {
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

  if (!planet.unitBuild[buildUnitsType[unit.type]].queue.length) {
    return
  }

  const { next, rejected } = canCheckQueue(task, batch)
    ? await findNextBuild(task, player, planet, unit.type, second)
    : { next: nextBuild(player, planet, unit.type, second, task), rejected: [] }

  await planet.save()
  await taskRepository.saveRejectedTasks(rejected)
  if (next) {
    await taskRepository.createStartBuildUnitsTask(next)
  }
  return rejected
}

async function findNextBuild(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  player: IPlayerDocument,
  planet: IPlanetDocument,
  unitType: UnitTypes,
  second: number
) {
  const playerUnits = await playerUnitsRepository.findBuildInventory(task.data.playerId)
  const playerFleets = await fleetRepository.findBuildInventory(task.data.playerId)

  return findNextStart(task, second, {
    takeNext: (parent) => nextBuild(player, planet, unitType, second, parent),
    checkStart: ({ build }) => {
      const unit = getPlayerUnit(player, build.unitId, planet)
      if (!unit) {
        throw new GameEngineError('INVALID_UNIT')
      }
      planBuild(player, planet, unit, build.amount, playerUnits, playerFleets, second)
    },
    continueErrors: CONTINUE_BUILD_QUEUE_ERRORS
  })
}

export default processStartBuildUnitsTaskError
