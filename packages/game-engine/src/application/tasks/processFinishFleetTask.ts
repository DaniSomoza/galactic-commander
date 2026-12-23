import { fleetTypes } from '../../domain/types/IFleet'
import toPlainUnit from '../../infrastructure/mongodb/toPlainUnit'
import getFleetDuration from '../../domain/fleets/getFleetDuration'
import localMission from '../../domain/fleets/localMission'
import { station } from './fleetStation'
import type { BattleResult } from '../../domain/combat/resolveBattle'
import getAmountOfTroops from '../../domain/fleets/getAmountOfTroops'
import getPlanetLimit from '../../domain/fleets/getPlanetLimit'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import createFleetErrorMessage from '../messages/createFleetErrorMessage'
import FLEET_ERRORS from '../../domain/errors/fleetErrors'
import { tryCompletionTime } from '../../domain/tasks/completionTime'
import { createTask, ParentTask } from './taskFactory'
import FleetModel, { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { FINISH_FLEET_TASK_TYPE, FinishFleetTaskType, ITask } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import createExplorationReport from '../messages/createExplorationReport'

export async function loadArrival(task: ITaskTypeDocument<FinishFleetTaskType>) {
  // get all the required data from DB
  const player = await playerRepository.findForFlight(task.data.playerId)
  const fromPlanet = await planetRepository.findPlanetById(task.data.fromPlanetId)
  const toPlanet = await planetRepository.findPlanetById(task.data.toPlanetId)
  const fleet = await fleetRepository.findFleetById(task.data.fleetId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  if (!fromPlanet) {
    throw new GameEngineError('INVALID_FROM_PLANET')
  }

  if (!toPlanet) {
    throw new GameEngineError('INVALID_TO_PLANET')
  }

  if (toPlanet._id.equals(fromPlanet._id) && !localMission(task.data.fleetType)) {
    throw new GameEngineError('INVALID_PLANET')
  }

  if (
    !fleet ||
    fleet.isFinished ||
    fleet.isStationed ||
    fleet.deposit !== task.data.deposit ||
    (fleet.fleetType === 'TRANSPORT_FLEET_TYPE' &&
      !fleet.isReturning &&
      (fleet.deposit === undefined || fleet.deposit > fleet.resources)) ||
    fleet.taskId !== task._id.toString() ||
    fleet.playerId !== task.data.playerId ||
    fleet.isReturning !== task.data.isReturning ||
    fromPlanet.universeId !== task.universeId ||
    toPlanet.universeId !== task.universeId ||
    fleet.resources !== task.data.resources ||
    fleet.fleetType !== task.data.fleetType ||
    fleet.arriveAt !== task.data.arriveAt ||
    task.executeTaskAt !== fleet.arriveAt ||
    !Number.isSafeInteger(fleet.duration) ||
    fleet.duration < 0 ||
    fleet.units.length !== task.data.units.length ||
    fleet.units.some(
      ({ unit, amount }) =>
        !task.data.units.some((saved) => saved.unit.name === unit.name && saved.amount === amount)
    ) ||
    !fleet.fromPlanet?._id.equals(fromPlanet._id) ||
    !fleet.toPlanet?._id.equals(toPlanet._id)
  ) {
    throw new GameEngineError('INVALID_FLEET')
  }

  if (!fleetTypes.includes(fleet.fleetType)) {
    throw new GameEngineError('FLEET_TYPE_NOT_IMPLEMENTED')
  }
  return { task, player, fromPlanet, toPlanet, fleet }
}

export type Arrival = Awaited<ReturnType<typeof loadArrival>>

async function processFinishFleetTask(
  task: ITaskTypeDocument<FinishFleetTaskType>,
  second: number
) {
  return settleArrival(await loadArrival(task), second)
}

export function unloadTransport(fleet: IFleetDocument, planet: IPlanetDocument) {
  if (fleet.fleetType === 'TRANSPORT_FLEET_TYPE' && !fleet.isReturning) {
    const amount = Math.min(fleet.deposit!, fleet.resources)
    planet.resources += amount
    fleet.resources -= amount
  }
}

export async function settleArrival(
  { task, player, fromPlanet, toPlanet, fleet }: Arrival,
  second: number,
  battle?: BattleResult
) {
  if (fleet.isFinished) {
    await fleet.save()
    return []
  }
  if (!battle) {
    unloadTransport(fleet, toPlanet)
    if (toPlanet.isModified('resources')) {
      await toPlanet.save()
    }
  }
  if (
    fleet.isReturning ||
    fleet.fleetType === 'DEPLOY_FLEET_TYPE' ||
    fromPlanet._id.equals(toPlanet._id)
  ) {
    return station(fleet, toPlanet, player, second)
  }

  let failure: string | undefined
  if (fleet.fleetType === 'COLONIZE_FLEET_TYPE') {
    // Slots are not reserved at departure. The universe lock serializes arrivals.
    const control = battle
      ? battle.stacks.some((s) => s.player === player.user.username && s.side === battle.winner) &&
        battle.stacks.some(
          (s) => s.side === battle.winner && s.unit.role === 'troop' && s.alive > 0
        )
      : getAmountOfTroops(fleet.units) > 0
    failure = control
      ? colonizationFailure({ fleet, player, toPlanet })
      : FLEET_ERRORS.COLONIZATION_REQUIRES_TROOPS
    if (!failure) {
      toPlanet.ownerId = task.data.playerId
      toPlanet.colonizedAt = second
      toPlanet.lastResourceProductionTime = second
      await PlayerModel.updateOne(
        { _id: player._id, universeId: task.universeId },
        { $addToSet: { 'planets.colonies': toPlanet._id } }
      )
      return station(fleet, toPlanet, player, second)
    }
  }

  const duration = battle
    ? getFleetDuration(toPlanet, fromPlanet, fleet.units, player)
    : fleet.duration
  const executeTaskAt =
    duration === null ? null : tryCompletionTime(second, Math.max(1000, duration))
  if (fleet.fleetType === 'EXPLORE_FLEET_TYPE') {
    await recordExploration({ fleet, player, fromPlanet, toPlanet, second })
  }
  if (executeTaskAt === null) {
    const message = await createFleetErrorMessage(task, FLEET_ERRORS.RETURN_STRANDED, second, fleet)
    await message?.save()
    return station(fleet, toPlanet, player, second)
  }
  if (failure) {
    const message = await createFleetErrorMessage(task, failure, second, fleet)
    await message?.save()
  }
  fleet.duration = executeTaskAt - second
  return returnFleet({
    executeTaskAt,
    parent: task,
    fleet,
    player,
    fromPlanet,
    toPlanet,
    taskData: task.data,
    second
  })
}

export default processFinishFleetTask

type Landing = {
  fleet: IFleetDocument
  player: FlightPlayer
  toPlanet: IPlanetDocument
}

function colonizationFailure({ fleet, player, toPlanet }: Landing) {
  if (!toPlanet.exploredBy.includes(fleet.playerId)) {
    return FLEET_ERRORS.UNEXPLORED_DESTINATION
  }
  if (toPlanet.ownerId !== null) {
    return FLEET_ERRORS.PLANET_OCCUPIED
  }
  if (player.planets.colonies.length >= getPlanetLimit(player)) {
    return FLEET_ERRORS.NO_PLANET_SLOTS
  }
}

type ReturnFleet = {
  parent: ParentTask
  fleet: IFleetDocument
  player: FlightPlayer
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  taskData: ITask<'FINISH_FLEET_UNITS_TASK'>['data']
  second: number
}

async function returnFleet({
  executeTaskAt,
  parent,
  fleet,
  player,
  fromPlanet,
  toPlanet,
  taskData,
  second
}: ReturnFleet & { executeTaskAt: number }) {
  const units = fleet.units.map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount }))
  // finish actual fleet
  fleet.isFinished = true

  // create returning fleet
  const newReturningFleet = new FleetModel({
    playerId: player._id.toString(),
    units,
    isReturning: true,
    isFinished: false,
    fromPlanet: toPlanet,
    toPlanet: fromPlanet,
    startedAt: second,
    arriveAt: executeTaskAt,
    duration: executeTaskAt - second,
    fleetType: taskData.fleetType,
    resources: fleet.resources
  })

  const finishFleetTask = createTask({
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: toPlanet._id.toString(),
      toPlanetId: fromPlanet._id.toString(),
      units,
      resources: fleet.resources,
      fleetType: taskData.fleetType,
      allUnitsInThePlanet: taskData.allUnitsInThePlanet,
      allResourcesInThePlanet: taskData.allResourcesInThePlanet,
      isReturning: true,
      arriveAt: executeTaskAt,
      fleetId: newReturningFleet._id.toString()
    },
    parent,
    isCancellable: true,
    executeTaskAt
  })
  const taskModel = getTaskModel<FinishFleetTaskType>()
  const newTask = new taskModel(finishFleetTask)

  newReturningFleet.taskId = newTask._id.toString()

  await newTask.save()
  await fleet.save()
  await newReturningFleet.save()
  return [newTask]
}

async function recordExploration({
  fleet,
  player,
  fromPlanet,
  toPlanet,
  second
}: Omit<ReturnFleet, 'parent' | 'taskData'>) {
  toPlanet.isExplored = true
  // create the exploration report
  const planetOwner = toPlanet.ownerId
    ? await playerRepository.findForFlight(toPlanet.ownerId)
    : null
  const unitsInThePlanet = await playerUnitsRepository.findUnitsInThePlanet(toPlanet._id.toString())

  const orbital = []
  for (const fleet of await fleetRepository.findOrbit(String(toPlanet._id))) {
    orbital.push({
      player: await playerRepository.findForFlight(fleet.playerId),
      units: fleet.units,
      orbit: true
    })
  }
  const explorationReport = createExplorationReport({
    player,
    planet: toPlanet,
    planetOwner,
    unitsInThePlanet: [...unitsInThePlanet, ...orbital],
    fleetId: fleet._id.toString(),
    fromPlanetCoordinates: fromPlanet.coordinates,
    second
  })

  const isAlreadyExplored = toPlanet.exploredBy.some(
    (exploredPlayer) => exploredPlayer === player._id.toString()
  )

  if (!isAlreadyExplored) {
    toPlanet.exploredBy.push(player._id.toString())
  }

  await toPlanet.save()
  await explorationReport.save()
}
