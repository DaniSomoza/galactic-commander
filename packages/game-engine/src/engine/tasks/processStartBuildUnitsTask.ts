import {
  ITask,
  PENDING_TASK_STATUS,
  StartBuildUnitsTaskType,
  FinishBuildUnitsTaskType,
  FINISH_BUILD_UNITS_TASK_TYPE
} from '../../types/ITask'
import getTaskModel, { ITaskTypeDocument } from '../../models/TaskModel'
import playerRepository from '../../repositories/playerRepository'
import GameEngineError from '../errors/GameEngineError'
import BUILD_UNITS_ERRORS from '../errors/buildUnitsErrors'
import getSecond from '../../helpers/getSecond'
import checkUnitRequirements from '../units/checkUnitRequirements'
import isHeroAlreadyBuild from '../units/isHeroAlreadyBuild'
import isValidUnitAmount from '../units/isValidUnitAmount'
import computedBonus from '../bonus/computedBonus'
import { UnitTypes } from '../../types/IUnit'
import { IBonus } from '../../types/IBonus'
import { IPlanet } from '../../types/IPlanet'
import getPlayerUnit from '../units/getPlayerUnit'
import playerUnitsRepository from '../../repositories/playerUnitsRepository'
import fleetRepository from '../../repositories/fleetRepository'

async function processStartBuildUnitsTask(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  second: number
) {
  // TODO: promise all 3 request
  // get all the required data from DB
  const player = await playerRepository.findPlayerById(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.INVALID_PLAYER)
  }

  const planet = player.planets.colonies.find(
    (playerColony) => playerColony._id.toString() === task.data.planetId
  )

  if (!planet) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.INVALID_PLANET_OWNER)
  }

  const unit = getPlayerUnit(player, task.data.build.unitId, planet)

  if (!unit) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.INVALID_UNIT)
  }

  if (unit.type === 'TROOP' && !!planet.unitBuild.troops.activeBuild) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.ALREADY_BUILDING_TROOPS)
  }

  if (unit.type === 'SPACESHIP' && !!planet.unitBuild.spaceships.activeBuild) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.ALREADY_BUILDING_SPACESHIPS)
  }

  if (unit.type === 'DEFENSE' && !!planet.unitBuild.defenses.activeBuild) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.ALREADY_BUILDING_DEFENSES)
  }

  const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())
  const playerFleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())

  const buildUnitsType: Record<UnitTypes, keyof IPlanet['unitBuild']> = {
    TROOP: 'troops',
    SPACESHIP: 'spaceships',
    DEFENSE: 'defenses'
  }

  const { isUnitAvailable, requirements } = checkUnitRequirements(unit, player)
  const isValidAmount = isValidUnitAmount(
    unit,
    task.data.build.amount,
    player,
    playerUnits,
    playerFleets
  )
  const isHeroUnitAlreadyBuild = isHeroAlreadyBuild(unit, playerUnits)

  const resourceCost = unit.resourceCost * task.data.build.amount
  const unitEnergyCost = unit.energyCost || 0
  const energy = unitEnergyCost * task.data.build.amount

  const hasEnoughResources = planet.resources >= resourceCost

  // if the units can not be built, the next units of the build queue are scheduled by the error
  // handler (processStartBuildUnitsTaskError)
  if (!isUnitAvailable) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.UNIT_NOT_AVAILABLE, requirements)
  }

  if (!isValidAmount) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.INVALID_UNIT_AMOUNT)
  }

  if (isHeroUnitAlreadyBuild) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.HERO_ALREADY_BUILD)
  }

  if (!hasEnoughResources) {
    throw new GameEngineError(BUILD_UNITS_ERRORS.NO_RESOURCES_AVAILABLE, {
      resourceCost,
      planetResources: planet.resources
    })
  }

  const buildUnitsBono: Record<UnitTypes, keyof IBonus> = {
    TROOP: 'TROOPS_TRAINING_BONUS',
    SPACESHIP: 'FLEET_BUILDING_BONUS',
    DEFENSE: 'DEFENSES_BUILDING_BONUS'
  }

  const buildUnitsBonus = computedBonus(player.perks, buildUnitsBono[unit.type])
  const duration = task.data.build.amount * unit.buildBaseTime * (100 / buildUnitsBonus)

  const executeTaskAt = getSecond(second + duration)

  // TODO: implement createBaseTask helper function
  const finishBuildUnitsTask: ITask<FinishBuildUnitsTaskType> = {
    type: FINISH_BUILD_UNITS_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      planetId: planet._id.toString(),
      build: {
        unitId: task.data.build.unitId,
        amount: task.data.build.amount,
        unitType: unit.type,
        duration,
        resourceCost,
        energy
      }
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
  const taskModel = getTaskModel<FinishBuildUnitsTaskType>()
  const newTask = new taskModel(finishBuildUnitsTask)

  planet.unitBuild[buildUnitsType[unit.type]].activeBuild = {
    unitId: unit._id.toString(),
    unitName: unit.name,
    unitType: unit.type,
    amount: task.data.build.amount,
    taskId: newTask._id.toString(),
    executeTaskAt,
    energy,
    resourceCost
  }

  planet.resources -= resourceCost

  // sequential saves: the task is processed in a transaction (see processTasks)
  return [await newTask.save(), await planet.save(), await player.save()]
}

export default processStartBuildUnitsTask
