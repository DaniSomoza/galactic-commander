import { logger, taskContext } from '../../infrastructure/logging/engineLogger'
import { recordTask } from '../../infrastructure/metrics/engineMetrics'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { ConquestLanding, findConquest } from '../tasks/conquest'
import { Arrival, settleArrival } from '../tasks/fleetArrival'
import { recordTaskFailure, Transaction } from '../tasks/taskExecutor'
import {
  attacks,
  BattleTrigger,
  lostBonusUnits,
  PlanetBattle,
  resolvePlanetBattle,
  settlePlanetBattle,
  survivesBattle
} from './planetBattle'
import { ArrivalPhaseTask, Completion, loadPlanetVisits, PlanetVisit } from './planetVisits'
import { BattleForces, loadBattleForces, observing } from './prepareForces'
import { produceForPlayers } from './processResourceProduction'
import settleConquests from './settleConquests'
import updatePerks from './updatePerks'

// Read and settle the entire arrival phase in one transaction. A retry rebuilds
// the batch from pending tasks and current fleets before applying any effects.
export default async function processArrivals(
  tasks: ArrivalPhaseTask[],
  second: number,
  transact: Transaction
) {
  if (!tasks.length) {
    return
  }
  const started = Date.now()
  let attempts = 0
  let pending = tasks

  // A failure affects the whole batch. Log only after transaction retries are exhausted.
  const { completions, battles } = await transact(async () => {
    attempts++
    pending = (await taskRepository.findPendingByIds(tasks.map((t) => t._id))) as ArrivalPhaseTask[]
    const settled = await settleArrivals(pending, second)
    await completeTasks(settled.completions, second, started)
    return settled
  }).catch((error: unknown) => {
    const durationMs = Date.now() - started
    for (const task of pending) {
      recordTaskFailure(taskContext(task, second), error, 'arrival_batch', durationMs, attempts)
    }
    throw error
  })

  const durationMs = Date.now() - started
  for (const completion of completions) {
    logCompletion(completion, second, durationMs, attempts)
  }
  for (const { trigger, result } of battles) {
    logger.info({
      event: 'battle_settled',
      second,
      planetId: String(trigger.planet._id),
      rounds: result.rounds.length,
      outcome: result.reason,
      players: result.players.length,
      durationMs
    })
  }
}

async function settleArrivals(tasks: ArrivalPhaseTask[], second: number) {
  const { arrivals, visits, rejected } = await loadPlanetVisits(tasks)
  const disputed = visits.filter((visit) => findHostileArrival(visit) || visit.expiring.length)

  // These tasks have no playerId in the earlier production phase. Include the
  // owners at risk so their stock is current before it is looted or transferred.
  const involved = new Set(arrivals.map(({ fleet }) => fleet.playerId))
  for (const { planet } of disputed) {
    if (planet.ownerId) {
      involved.add(planet.ownerId)
    }
  }
  await produceForPlayers([...involved], second)

  const battles = await resolveBattles(disputed, [...involved], second)
  const landingsByPlanetId = findConquestLandings(visits, battles)
  for (const battle of battles.values()) {
    await settlePlanetBattle(battle)
  }
  for (const arrival of arrivals) {
    if (!observing(arrival) && !battles.has(String(arrival.toPlanet._id))) {
      await settleArrival(arrival, second)
    }
  }
  const contested = visits.filter(
    ({ planetId, planet, expiring }) =>
      expiring.length ||
      landingsByPlanetId.has(planetId) ||
      (planet.conquests.length && battles.has(planetId))
  )
  await settleConquests(contested, landingsByPlanetId, battles, second)
  for (const battle of battles.values()) {
    for (const [playerId, units] of lostBonusUnits(battle)) {
      await updatePerks(playerId, units, second)
    }
  }
  // Probes report the outcome of the second.
  for (const arrival of arrivals.filter(observing)) {
    await settleArrival(arrival, second)
  }

  const processed: Completion[] = [
    ...arrivals.map(({ task }) => ({ task })),
    ...visits.flatMap(({ expiring }) => expiring.map((task) => ({ task })))
  ]
  return { completions: [...rejected, ...processed], battles: [...battles.values()] }
}

function findHostileArrival({ planet, arrivals }: PlanetVisit) {
  return arrivals.find(
    (arrival) => attacks(arrival) || (colonizes(arrival) && planet.ownerId === null)
  )
}

function colonizes({ fleet }: Arrival) {
  return !fleet.isReturning && fleet.fleetType === 'COLONIZE_FLEET_TYPE'
}

function conquers({ fleet }: Arrival) {
  return !fleet.isReturning && fleet.fleetType === 'CONQUEST_FLEET_TYPE'
}

// At most one battle per planet: every arrival and expiry of the second shares it.
// Resolve them all from the same opening state before settling any of them.
async function resolveBattles(visits: PlanetVisit[], involved: string[], second: number) {
  const battles = new Map<string, PlanetBattle>()
  if (!visits.length) {
    return battles
  }
  const conquerors = visits.flatMap(({ planet }) => planet.conquests.map((c) => c.playerId))
  const presenceByPlanetId = await loadBattleForces(
    visits.map(({ planetId }) => planetId),
    [...involved, ...conquerors]
  )
  for (const visit of visits) {
    const presence = presenceByPlanetId.get(visit.planetId)!
    const trigger = findBattleTrigger(visit, presence)
    if (trigger) {
      const battle = resolvePlanetBattle(visit.arrivals, trigger, second, presence)
      battles.set(visit.planetId, battle)
    }
  }
  return battles
}

function findBattleTrigger(visit: PlanetVisit, presence: BattleForces): BattleTrigger | null {
  const { planet, expiring } = visit
  const hostile = findHostileArrival(visit)
  // A conqueror that left its alliance may have nobody on the planet: there is no final battle.
  const expiry = expiring.find((task) => {
    const conquest = findConquest(planet, String(task._id))!
    return hasForces(conquest.playerId, visit, presence)
  })
  const task = hostile?.task ?? expiry
  if (!task) {
    return null
  }
  const threatensOwner = !!expiry || (!!hostile && attacks(hostile))
  return {
    taskId: String(task._id),
    planet,
    attackedOwner: threatensOwner ? planet.ownerId : null
  }
}

function hasForces(playerId: string, { arrivals }: PlanetVisit, presence: BattleForces) {
  const { orbit, stationed, sideByPlayerId } = presence
  const sideOf = (id: string) => sideByPlayerId.get(id) ?? id
  const garrisons = stationed.filter(({ units }) => units.some(({ amount }) => amount > 0))
  const occupants = [
    ...orbit.map((fleet) => fleet.playerId),
    ...arrivals.filter((arrival) => !observing(arrival)).map(({ fleet }) => fleet.playerId),
    ...garrisons.flatMap(({ player }) => (player ? [String(player._id)] : []))
  ]
  return occupants.some((id) => sideOf(id) === sideOf(playerId))
}

// Keep the original manifests: landing merges the fleets and battles reduce them.
function findConquestLandings(visits: PlanetVisit[], battles: Map<string, PlanetBattle>) {
  const landingsByPlanetId = new Map<string, ConquestLanding[]>()
  for (const { planetId, arrivals } of visits) {
    const battle = battles.get(planetId)
    const landings = arrivals.filter(conquers).map(({ task, fleet }) => {
      const { playerId, fleetType, units, resources, fromPlanet, toPlanet } = fleet
      return {
        task,
        fleet: { playerId, fleetType, units, resources, fromPlanet, toPlanet },
        survived: !battle || survivesBattle(battle, fleet)
      }
    })
    if (landings.length) {
      landingsByPlanetId.set(planetId, landings)
    }
  }
  return landingsByPlanetId
}

async function completeTasks(completions: Completion[], second: number, started: number) {
  for (const { task, error } of completions) {
    const updated = await taskRepository.updatePendingTaskStatus(task._id, {
      status: error ? 'ERROR' : 'PROCESSED',
      processedAt: second,
      processingDuration: Date.now() - started,
      errorCode: error?.code ?? null,
      errorDetails: error?.message ?? null
    })
    if (!updated) {
      throw new Error('Arrival changed during battle')
    }
  }
}

function logCompletion(
  { task, error }: Completion,
  second: number,
  durationMs: number,
  attempts: number
) {
  const context = taskContext(task, second)
  recordTask(error ? 'rejected' : 'processed', context.lagMs, durationMs, attempts)
  if (error) {
    logger.warn({
      ...context,
      event: 'task_rejected',
      errorCode: error.code,
      durationMs,
      attempts
    })
  } else {
    logger.info({ ...context, event: 'task_processed', durationMs, attempts })
  }
}
