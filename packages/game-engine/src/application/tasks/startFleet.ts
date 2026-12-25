import { cancelInterruptedConquests, loadConquestContext } from './conquest'
import { applyFleetFit } from './fleetStation'
import localMission from '../../domain/fleets/localMission'
import completionTime from '../../domain/tasks/completionTime'
import planFleet from '../../domain/fleets/planFleet'
import scheduleFlight from './scheduleFlight'
import { ParentTask } from './taskFactory'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { StartFleetTaskData } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import getFleetDuration from '../../domain/fleets/getFleetDuration'
import hasFleetSlotsAvailable from '../../domain/fleets/hasFleetSlotsAvailable'

// Validates a departure with the current game state and starts the flight. The task can be an order
// of the player or the continuation of an automatic exploration.
async function startFleet(
  task: ParentTask & { executeTaskAt: number | null },
  order: StartFleetTaskData,
  second: number
) {
  const player = await playerRepository.findForFlight(order.playerId)
  const fromPlanet = await planetRepository.findPlanetById(order.fromPlanetId)
  const toPlanet =
    order.toPlanetId === order.fromPlanetId
      ? fromPlanet
      : await planetRepository.findPlanetById(order.toPlanetId)

  if (!player) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  const exploring = order.fleetType === 'EXPLORE_FLEET_TYPE'
  if (!fromPlanet || (exploring && fromPlanet.ownerId !== order.playerId)) {
    throw new GameEngineError('INVALID_FROM_PLANET')
  }

  if (!toPlanet) {
    throw new GameEngineError('INVALID_TO_PLANET')
  }

  const local = toPlanet._id.equals(fromPlanet._id)
  if (local && !localMission(order.fleetType)) {
    throw new GameEngineError('INVALID_PLANET')
  }

  if (!exploring && !toPlanet.exploredBy.includes(order.playerId)) {
    throw new GameEngineError('UNEXPLORED_DESTINATION')
  }

  // Check it after the exploration: the error must not reveal an unexplored principal planet.
  if (order.fleetType === 'CONQUEST_FLEET_TYPE' && toPlanet.isPrincipal) {
    throw new GameEngineError('PRINCIPAL_PLANET')
  }

  const { playerId, fromPlanetId, fleetType, deposit, isAutomatic } = order
  const home = fromPlanet.ownerId === playerId
  const surface = await playerUnitsRepository.findPlayerUnitsInThePlanet(playerId, fromPlanetId)
  const orbit = home ? undefined : (await fleetRepository.findOrbit(fromPlanetId, playerId))[0]
  const afterBattle =
    fromPlanet.lastBattleAt === second && task.executeTaskAt === second && !exploring
  const { units, remaining, resources } = planFleet(
    order,
    surface?.units ?? [],
    orbit,
    home ? fromPlanet.resources : 0,
    player.perks,
    afterBattle
  )
  const flightsInProgress = await fleetRepository.countActive(playerId)
  if (!hasFleetSlotsAvailable(player, flightsInProgress)) {
    throw new GameEngineError('NO_FLEET_SLOTS_AVAILABLE')
  }
  const fleetDuration = getFleetDuration(fromPlanet, toPlanet, units, player)
  if (fleetDuration === null) {
    throw new GameEngineError('INVALID_FLEET_SPEED')
  }
  const executeTaskAt = completionTime(second, fleetDuration, 'INVALID_FLEET_DURATION')
  // A local order never leaves the planet, so it retains its priority for surface control.
  let stationedAt: number | undefined
  if (local) {
    stationedAt = orbit?.stationedAt ?? surface?.stationedAt ?? second
  }

  if (surface) {
    surface.units = remaining.surface
    await surface.save()
  }
  if (orbit) {
    orbit.units = remaining.aboard
    orbit.resources -= resources
    await applyFleetFit(orbit, fromPlanet, { player, second, mode: 'orbit' })
    if (!remaining.reuse) {
      await orbit.save()
    }
  } else if (home) {
    fromPlanet.resources -= resources
  }
  if (fromPlanet.isModified('resources')) {
    await fromPlanet.save()
  }

  const children = await scheduleFlight(
    task,
    {
      playerId,
      fromPlanet,
      toPlanet,
      units,
      resources,
      fleetType,
      deposit,
      isAutomatic,
      isReturning: false,
      stationedAt,
      startedAt: second,
      arriveAt: executeTaskAt
    },
    remaining.reuse ? orbit : undefined
  )
  // A local mission never leaves the planet.
  if (fromPlanet.conquests.length && !local) {
    const context = await loadConquestContext([fromPlanet])
    await cancelInterruptedConquests(fromPlanet, context, second)
    await fromPlanet.save()
  }
  return children
}

export default startFleet
