import completionTime from '../../domain/tasks/completionTime'
import planFleet from '../../domain/fleets/planFleet'
import { createTask, ParentTask } from './taskFactory'
import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import { IPlayerUnitsDocument } from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
  ITask,
  StartFleetTaskType
} from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import getFleetDuration from '../../domain/fleets/getFleetDuration'
import hasFleetSlotsAvailable from '../../domain/fleets/hasFleetSlotsAvailable'
import toPlainUnit from '../../infrastructure/mongodb/toPlainUnit'

async function processStartFleetTask(task: ITaskTypeDocument<StartFleetTaskType>, second: number) {
  // get all the required data from DB
  const player = await playerRepository.findForFlight(task.data.playerId)
  const fromPlanet = await planetRepository.findPlanetById(task.data.fromPlanetId)
  const toPlanet = await planetRepository.findPlanetById(task.data.toPlanetId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  if (!fromPlanet || fromPlanet.ownerId !== task.data.playerId) {
    throw new GameEngineError('INVALID_FROM_PLANET')
  }

  if (!toPlanet) {
    throw new GameEngineError('INVALID_TO_PLANET')
  }

  if (toPlanet._id.equals(fromPlanet._id)) {
    throw new GameEngineError('INVALID_PLANET')
  }

  const isSameUniverse =
    fromPlanet.universeId === player.universeId && toPlanet.universeId === player.universeId

  if (!isSameUniverse) {
    throw new GameEngineError('INVALID_UNIVERSE')
  }

  // check fleet slots (returning fleets are also included)
  const activeFleetCount = await fleetRepository.countActive(player._id.toString())

  if (!hasFleetSlotsAvailable(player, activeFleetCount)) {
    throw new GameEngineError('NO_FLEET_SLOTS_AVAILABLE')
  }

  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    fromPlanet._id.toString()
  )

  if (!playerUnitsInThePlanet) {
    throw new GameEngineError('INVALID_UNITS_IN_THE_PLANET')
  }

  const fleetUnits = planFleet(task.data, playerUnitsInThePlanet.units, fromPlanet.resources)
  if (task.data.fleetType === 'EXPLORE_FLEET_TYPE') {
    return processStartExploreFleetTask({
      parent: task,
      player,
      fromPlanet,
      toPlanet,
      taskData: { ...task.data, units: fleetUnits },
      second,
      playerUnitsInThePlanet
    })
  }

  throw new GameEngineError('FLEET_TYPE_NOT_IMPLEMENTED')
}

export default processStartFleetTask

type StartExploreFleetType = {
  parent: ParentTask
  player: FlightPlayer
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  taskData: ITask<'START_FLEET_UNITS_TASK'>['data']
  second: number
  playerUnitsInThePlanet: IPlayerUnitsDocument
}

async function processStartExploreFleetTask({
  parent,
  player,
  fromPlanet,
  toPlanet,
  taskData,
  second,
  playerUnitsInThePlanet
}: StartExploreFleetType) {
  const fleetDuration = getFleetDuration(fromPlanet, toPlanet, taskData.units, player)
  if (fleetDuration === null) {
    throw new GameEngineError('INVALID_FLEET_SPEED')
  }
  const executeTaskAt = completionTime(second, fleetDuration, 'INVALID_FLEET_DURATION')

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

  const finishFleetTask = createTask({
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
    parent,
    isCancellable: true,
    executeTaskAt
  })
  const taskModel = getTaskModel<FinishFleetTaskType>()
  const newTask = new taskModel(finishFleetTask)

  newPlayerFleet.taskId = newTask._id.toString()

  // sequential saves: the task is processed in a transaction (see processTasks)
  await newTask.save()
  await playerUnitsInThePlanet.save()
  await newPlayerFleet.save()
  return [newTask]
}
