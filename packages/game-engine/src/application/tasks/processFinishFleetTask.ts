import { fleetTypes } from '../../domain/types/IFleet'
import toPlainUnit from '../../infrastructure/mongodb/toPlainUnit'
import getFleetDuration from '../../domain/fleets/getFleetDuration'
import fitSurvivors from '../../domain/fleets/fitSurvivors'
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
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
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

  if (toPlanet._id.equals(fromPlanet._id)) {
    throw new GameEngineError('INVALID_PLANET')
  }

  if (
    !fleet ||
    fleet.isFinished ||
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

export async function settleArrival(
  { task, player, fromPlanet, toPlanet, fleet }: Arrival,
  second: number,
  battle?: BattleResult,
  lootReturns?: PlannedReturn[]
) {
  if (battle && fleet.units.length === 0) {
    if (fleet.resources > 0) {
      toPlanet.resources += fleet.resources
      await toPlanet.save()
    }
    fleet.isFinished = true
    fleet.resources = 0
    await fleet.save()
    return []
  }
  if (task.data.isReturning || fleet.fleetType === 'DEPLOY_FLEET_TYPE') {
    return landFleet({
      fleet,
      player,
      toPlanet
    })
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
      return landFleet({ fleet, player, toPlanet })
    }
  }

  // Decide whether a return can be scheduled before depositing any overflow.
  const original = fleet.units
  const fitted = battle ? fitSurvivors(task.data, original, fleet.resources, player.perks) : null
  const duration = fitted
    ? getFleetDuration(toPlanet, fromPlanet, fitted.units, player)
    : fleet.duration
  const executeTaskAt =
    duration === null ? null : tryCompletionTime(second, Math.max(1000, duration))
  if (fleet.fleetType === 'EXPLORE_FLEET_TYPE') {
    await recordExploration({ fleet, player, fromPlanet, toPlanet, second })
  }
  if (executeTaskAt === null) {
    const message = await createFleetErrorMessage(task, FLEET_ERRORS.RETURN_STRANDED, second, fleet)
    await message?.save()
    return landFleet({ fleet, player, toPlanet })
  }
  if (failure) {
    const message = await createFleetErrorMessage(task, failure, second, fleet)
    await message?.save()
  }
  if (fitted) {
    const excess = original
      .map(({ unit, amount }) => ({
        unit,
        amount: amount - (fitted.units.find((u) => u.unit.name === unit.name)?.amount ?? 0)
      }))
      .filter((u) => u.amount > 0)
    if (excess.length || fleet.resources > fitted.resources) {
      await deposit({ fleet, player, toPlanet }, excess, fleet.resources - fitted.resources)
    }
    fleet.units = original.flatMap(({ unit }) => {
      const survivor = fitted.units.find((u) => u.unit.name === unit.name)
      return survivor ? [{ unit, amount: survivor.amount }] : []
    })
    fleet.resources = fitted.resources
    fleet.duration = executeTaskAt - second
  }
  const plan = {
    executeTaskAt,
    parent: task,
    fleet,
    player,
    fromPlanet,
    toPlanet,
    taskData: task.data,
    second
  }
  if (lootReturns) {
    lootReturns.push(plan)
    return []
  }
  return returnFleet(plan)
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

async function landFleet(landing: Landing) {
  await deposit(landing, landing.fleet.units, landing.fleet.resources)
  landing.fleet.isFinished = true
  await landing.fleet.save()
  return []
}

async function deposit(
  { player, toPlanet }: Landing,
  units: IFleetDocument['units'],
  resources: number
) {
  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    toPlanet._id.toString()
  )

  const unitsInThePlanet =
    playerUnitsInThePlanet ||
    new PlayerUnitsModel({
      planet: toPlanet,
      player,
      units: []
    })

  // Merge only into the sender's garrison, regardless of who owns the planet.
  for (const { unit, amount } of units) {
    const stationed = unitsInThePlanet.units.find((item) => item.unit.name === unit.name)
    if (stationed) {
      stationed.amount += amount
    } else {
      unitsInThePlanet.units.push({ unit, amount })
    }
  }

  // planet resources
  toPlanet.resources += resources
  await unitsInThePlanet.save()
  await toPlanet.save()
  return []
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

export type PlannedReturn = ReturnFleet & { executeTaskAt: number }

export async function returnFleet(
  { executeTaskAt, parent, fleet, player, fromPlanet, toPlanet, taskData, second }: PlannedReturn,
  loot = 0
) {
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
    resources: fleet.resources + loot
  })

  const finishFleetTask = createTask({
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: toPlanet._id.toString(),
      toPlanetId: fromPlanet._id.toString(),
      units,
      resources: fleet.resources + loot,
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

  const explorationReport = createExplorationReport({
    player,
    planet: toPlanet,
    planetOwner,
    unitsInThePlanet,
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
