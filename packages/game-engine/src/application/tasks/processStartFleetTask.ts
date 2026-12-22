import fitSurvivors from '../../domain/fleets/fitSurvivors'
import canLoadResources from '../../domain/fleets/canLoadResources'
import completionTime from '../../domain/tasks/completionTime'
import planFleet from '../../domain/fleets/planFleet'
import { createTask } from './taskFactory'
import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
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

  const exploring = task.data.fleetType === 'EXPLORE_FLEET_TYPE'
  if (!fromPlanet || (exploring && fromPlanet.ownerId !== task.data.playerId)) {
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

  if (!exploring && !toPlanet.exploredBy.includes(task.data.playerId)) {
    throw new GameEngineError('UNEXPLORED_DESTINATION')
  }

  if (
    task.data.fleetType === 'ATTACK_FLEET_TYPE' &&
    (task.data.resources !== 0 || task.data.allResourcesInThePlanet)
  ) {
    throw new GameEngineError('INVALID_RESOURCES')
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

  // Recheck ownership at departure, including for scheduled orders.
  const availableResources = canLoadResources(fromPlanet, task.data.playerId)
    ? fromPlanet.resources
    : 0
  const taskData =
    fromPlanet.lastBattleAt === second && task.executeTaskAt === second && !exploring
      ? fitSurvivors(task.data, playerUnitsInThePlanet.units, availableResources, player.perks)
      : task.data
  const units = planFleet(taskData, playerUnitsInThePlanet.units, availableResources, player.perks)

  const fleetDuration = getFleetDuration(fromPlanet, toPlanet, units, player)
  if (fleetDuration === null) {
    throw new GameEngineError('INVALID_FLEET_SPEED')
  }
  const executeTaskAt = completionTime(second, fleetDuration, 'INVALID_FLEET_DURATION')

  // update planet units
  units.forEach((fleetUnit) => {
    const planetUnit = playerUnitsInThePlanet.units.find(
      ({ unit }) => unit.name === fleetUnit.unit.name
    )

    planetUnit!.amount -= fleetUnit.amount
  })

  // remove units without amount from the planet
  playerUnitsInThePlanet.units = playerUnitsInThePlanet.units.filter(({ amount }) => amount > 0)

  const newPlayerFleet = new FleetModel({
    playerId: player._id.toString(),
    units,
    isReturning: false,
    isFinished: false,
    fromPlanet,
    toPlanet,
    startedAt: second,
    arriveAt: executeTaskAt,
    duration: fleetDuration,
    fleetType: taskData.fleetType,
    resources: taskData.resources
  })

  const finishFleetTask = createTask({
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: fromPlanet._id.toString(),
      toPlanetId: toPlanet._id.toString(),
      units: units.map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
      resources: taskData.resources,
      fleetType: taskData.fleetType,
      allUnitsInThePlanet: false,
      allResourcesInThePlanet: false,
      isReturning: false,
      arriveAt: executeTaskAt,
      fleetId: newPlayerFleet._id.toString()
    },
    parent: task,
    isCancellable: true,
    executeTaskAt
  })
  const taskModel = getTaskModel<FinishFleetTaskType>()
  const newTask = new taskModel(finishFleetTask)

  newPlayerFleet.taskId = newTask._id.toString()

  // sequential saves: the task is processed in a transaction (see processTasks)
  if (taskData.resources > 0) {
    fromPlanet.resources -= taskData.resources
    await fromPlanet.save()
  }
  await newTask.save()
  await playerUnitsInThePlanet.save()
  await newPlayerFleet.save()
  return [newTask]
}

export default processStartFleetTask
