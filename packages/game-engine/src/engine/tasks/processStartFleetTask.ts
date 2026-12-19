import FleetModel from '../../models/FleetModel'
import { IPlanetDocument } from '../../models/PlanetModel'
import { IPlayerDocument } from '../../models/PlayerModel'
import { IPlayerUnitsDocument } from '../../models/PlayerUnitsModel'
import getTaskModel, { ITaskTypeDocument } from '../../models/TaskModel'
import fleetRepository from '../../repositories/fleetRepository'
import planetRepository from '../../repositories/planetRepository'
import playerRepository from '../../repositories/playerRepository'
import playerUnitsRepository from '../../repositories/playerUnitsRepository'
import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
  ITask,
  PENDING_TASK_STATUS,
  StartFleetTaskType
} from '../../types/ITask'
import GameEngineError from '../errors/GameEngineError'
import FLEET_ERRORS from '../errors/fleetErrors'
import getAmountOfTroops from '../fleets/getAmountOfTroops'
import getFleetDuration from '../fleets/getFleetDuration'
import getFleetResourceCapacity from '../fleets/getFleetResourceCapacity'
import getFleetTroopsCapacity from '../fleets/getFleetTroopsCapacity'
import hasFleetSlotsAvailable from '../fleets/hasFleetSlotsAvailable'
import isValidFleetUnits from '../fleets/isValidFleetUnits'
import isValidExploreFleet from '../fleets/isValidExploreFleet'
import { IFleetUnits } from '../../types/IFleet'
import toPlainUnit from '../../helpers/toPlainUnit'

async function processStartFleetTask(task: ITaskTypeDocument<StartFleetTaskType>, second: number) {
  // get all the required data from DB
  const player = await playerRepository.findPlayerById(task.data.playerId)
  const fromPlanet = await planetRepository.findPlanetById(task.data.fromPlanetId)
  const toPlanet = await planetRepository.findPlanetById(task.data.toPlanetId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_PLAYER)
  }

  if (!fromPlanet) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_FROM_PLANET)
  }

  if (!toPlanet) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_TO_PLANET)
  }

  if (toPlanet._id.equals(fromPlanet._id)) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_PLANET)
  }

  const isSameUniverse =
    fromPlanet.universeId === player.universeId && toPlanet.universeId === player.universeId

  if (!isSameUniverse) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_UNIVERSE)
  }

  // check fleet slots (returning fleets are also included)
  const activePlayerFleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())

  if (!hasFleetSlotsAvailable(player, activePlayerFleets.length)) {
    throw new GameEngineError(FLEET_ERRORS.NO_FLEET_SLOTS_AVAILABLE)
  }

  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    fromPlanet._id.toString()
  )

  if (!playerUnitsInThePlanet) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_UNITS_IN_THE_PLANET)
  }

  // units present in the planet (enough amount), no defenses and at least one spaceship
  const fleetUnitAmounts = task.data.units.map(({ unit, amount }) => ({
    unitName: unit.name,
    amount
  }))

  if (!isValidFleetUnits(fleetUnitAmounts, playerUnitsInThePlanet.units)) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_UNITS_IN_THE_PLANET)
  }

  // we use the units from the DB instead of the units provided in the task
  const fleetUnits: IFleetUnits[] = task.data.units.map(({ unit, amount }) => ({
    unit: playerUnitsInThePlanet.units.find((planetUnit) => planetUnit.unit.name === unit.name)!
      .unit,
    amount
  }))

  // explore fleets: only a single exploration unit and no resources
  if (task.data.fleetType === 'EXPLORE_FLEET_TYPE') {
    if (!isValidExploreFleet(fleetUnits)) {
      throw new GameEngineError(FLEET_ERRORS.INVALID_EXPLORE_FLEET_UNITS)
    }

    if (task.data.resources !== 0) {
      throw new GameEngineError(FLEET_ERRORS.INVALID_EXPLORE_FLEET_RESOURCES)
    }
  }

  // check troops capacity
  const troopsCapacity = getFleetTroopsCapacity(fleetUnits)
  const amountOfTroops = getAmountOfTroops(fleetUnits)

  if (amountOfTroops > troopsCapacity) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_AMOUNT_OF_TROOPS)
  }

  // check resources
  if (task.data.resources < 0 || task.data.resources > fromPlanet.resources) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_RESOURCES)
  }

  const fleetResourceCapacity = getFleetResourceCapacity(fleetUnits)

  if (task.data.resources > fleetResourceCapacity) {
    throw new GameEngineError(FLEET_ERRORS.INVALID_FLEET_RESOURCES_CAPACITY)
  }

  if (task.data.fleetType === 'EXPLORE_FLEET_TYPE') {
    return processStartExploreFleetTask({
      player,
      fromPlanet,
      toPlanet,
      taskData: { ...task.data, units: fleetUnits },
      second,
      playerUnitsInThePlanet
    })
  }

  throw new GameEngineError(FLEET_ERRORS.FLEET_TYPE_NOT_IMPLEMENTED)
}

export default processStartFleetTask

type StartExploreFleetType = {
  player: IPlayerDocument
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  taskData: ITask<'START_FLEET_UNITS_TASK'>['data']
  second: number
  playerUnitsInThePlanet: IPlayerUnitsDocument
}

async function processStartExploreFleetTask({
  player,
  fromPlanet,
  toPlanet,
  taskData,
  second,
  playerUnitsInThePlanet
}: StartExploreFleetType) {
  const fleetDuration = getFleetDuration(fromPlanet, toPlanet, taskData.units, player)
  const executeTaskAt = second + fleetDuration

  // update planet units
  taskData.units.forEach((fleetUnit) => {
    const planetUnit = playerUnitsInThePlanet.units.find(
      ({ unit }) => unit.name === fleetUnit.unit.name
    )

    planetUnit!.amount -= fleetUnit.amount
  })

  // remove units without amount from the planet
  playerUnitsInThePlanet.units = playerUnitsInThePlanet.units.filter(({ amount }) => amount > 0)

  const newPlayerFleet = new FleetModel({
    playerId: player._id.toString(),
    units: taskData.units,
    isReturning: false,
    isFinished: false,
    fromPlanet,
    toPlanet,
    startedAt: second,
    arriveAt: executeTaskAt,
    duration: fleetDuration,
    fleetType: taskData.fleetType,
    resources: 0
  })

  // TODO: implement createBaseTask helper function
  const finishFleetTask: ITask<FinishFleetTaskType> = {
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: fromPlanet._id.toString(),
      toPlanetId: toPlanet._id.toString(),
      units: taskData.units.map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
      resources: 0,
      fleetType: taskData.fleetType,
      allUnitsInThePlanet: false,
      allResourcesInThePlanet: false,
      isReturning: false,
      arriveAt: executeTaskAt,
      fleetId: newPlayerFleet._id.toString()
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
  const taskModel = getTaskModel<FinishFleetTaskType>()
  const newTask = new taskModel(finishFleetTask)

  newPlayerFleet.taskId = newTask._id.toString()

  // sequential saves: the task is processed in a transaction (see processTasks)
  return [await newTask.save(), await playerUnitsInThePlanet.save(), await newPlayerFleet.save()]
}
