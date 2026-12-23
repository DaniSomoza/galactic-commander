import { adjustFleet } from './fleetStation'
import localMission from '../../domain/fleets/localMission'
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

  const local = toPlanet._id.equals(fromPlanet._id)
  if (local && !localMission(task.data.fleetType)) {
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

  const { playerId, fromPlanetId, fleetType, deposit } = task.data
  const home = canLoadResources(fromPlanet, playerId)
  const surface = await playerUnitsRepository.findPlayerUnitsInThePlanet(playerId, fromPlanetId)
  const orbit = home ? undefined : (await fleetRepository.findOrbit(fromPlanetId, playerId))[0]
  if (!home && !orbit) {
    throw new GameEngineError('INVALID_UNITS_IN_THE_PLANET')
  }
  const afterBattle =
    fromPlanet.lastBattleAt === second && task.executeTaskAt === second && !exploring
  const { units, remaining, resources } = planFleet(
    task.data,
    surface?.units ?? [],
    orbit,
    fromPlanet.resources,
    player.perks,
    afterBattle
  )
  if (
    !remaining.reuse &&
    !hasFleetSlotsAvailable(player, await fleetRepository.countActive(playerId))
  ) {
    throw new GameEngineError('NO_FLEET_SLOTS_AVAILABLE')
  }
  const fleetDuration = getFleetDuration(fromPlanet, toPlanet, units, player)
  if (fleetDuration === null) {
    throw new GameEngineError('INVALID_FLEET_SPEED')
  }
  const executeTaskAt = completionTime(second, fleetDuration, 'INVALID_FLEET_DURATION')
  const stationedAt = local ? (orbit?.stationedAt ?? surface?.stationedAt ?? second) : undefined

  if (surface) {
    surface.units = remaining.surface
    await surface.save()
  }
  if (orbit) {
    orbit.units = remaining.aboard
    orbit.resources -= resources
    await adjustFleet(orbit, fromPlanet, player, second, 'orbit')
    if (!remaining.reuse) {
      await orbit.save()
    }
  } else {
    fromPlanet.resources -= resources
  }
  if (fromPlanet.isModified('resources')) {
    await fromPlanet.save()
  }

  const newPlayerFleet = remaining.reuse && orbit ? orbit : new FleetModel()
  newPlayerFleet.set({
    playerId,
    units,
    isStationed: false,
    stationedAt,
    deposit,
    isReturning: false,
    isFinished: false,
    fromPlanet,
    toPlanet,
    startedAt: second,
    arriveAt: executeTaskAt,
    duration: fleetDuration,
    fleetType,
    resources
  })

  const finishFleetTask = createTask({
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: fromPlanet._id.toString(),
      toPlanetId: toPlanet._id.toString(),
      units: units.map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
      resources,
      deposit,
      fleetType,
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
  await newTask.save()
  await newPlayerFleet.save()
  return [newTask]
}

export default processStartFleetTask
