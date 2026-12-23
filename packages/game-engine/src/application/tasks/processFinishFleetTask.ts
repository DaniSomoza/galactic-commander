import isValidDeposit from '../../domain/fleets/isValidDeposit'
import matchesManifest from '../../domain/fleets/matchesManifest'
import scheduleFlight from './scheduleFlight'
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
import { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { FinishFleetTaskType } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import createExplorationReport from '../messages/createExplorationReport'

export async function loadArrival(task: ITaskTypeDocument<FinishFleetTaskType>) {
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

  if (!fleet || fleet.isFinished || fleet.isStationed) {
    throw new GameEngineError('INVALID_FLEET')
  }

  const sameRoute =
    fromPlanet.universeId === task.universeId &&
    toPlanet.universeId === task.universeId &&
    fleet.fromPlanet?._id.equals(fromPlanet._id) &&
    fleet.toPlanet?._id.equals(toPlanet._id)
  const sameFlight =
    fleet.taskId === String(task._id) &&
    fleet.playerId === task.data.playerId &&
    fleet.arriveAt === task.data.arriveAt &&
    task.executeTaskAt === fleet.arriveAt &&
    Number.isSafeInteger(fleet.duration) &&
    fleet.duration >= 0
  if (!sameRoute || !sameFlight || !matchesManifest(fleet, task.data)) {
    throw new GameEngineError('INVALID_FLEET')
  }

  if (
    fleet.fleetType === 'TRANSPORT_FLEET_TYPE' &&
    !fleet.isReturning &&
    !isValidDeposit(fleet.deposit, fleet.resources)
  ) {
    throw new GameEngineError('INVALID_FLEET')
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
    failure = colonizationFailure({ fleet, player, toPlanet }, battle)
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
  fleet.isFinished = true
  await fleet.save()
  return scheduleFlight(task, {
    playerId: fleet.playerId,
    fleetType: fleet.fleetType,
    units: fleet.units,
    resources: fleet.resources,
    isReturning: true,
    fromPlanet: toPlanet,
    toPlanet: fromPlanet,
    startedAt: second,
    arriveAt: executeTaskAt
  })
}

export default processFinishFleetTask

function colonizationFailure(
  { fleet, player, toPlanet }: Pick<Arrival, 'fleet' | 'player' | 'toPlanet'>,
  battle?: BattleResult
) {
  if (battle) {
    const colonizerWon = battle.stacks.some(
      (stack) => stack.player === player.user.username && stack.side === battle.winner
    )
    // Surviving allied troops also secure the colony.
    const winnersHaveTroops = battle.stacks.some(
      (stack) => stack.side === battle.winner && stack.unit.role === 'troop' && stack.alive > 0
    )
    if (!colonizerWon || !winnersHaveTroops) {
      return FLEET_ERRORS.COLONIZATION_REQUIRES_TROOPS
    }
  } else if (!getAmountOfTroops(fleet.units)) {
    return FLEET_ERRORS.COLONIZATION_REQUIRES_TROOPS
  }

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

async function recordExploration({
  fleet,
  player,
  fromPlanet,
  toPlanet,
  second
}: Omit<Arrival, 'task'> & { second: number }) {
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
