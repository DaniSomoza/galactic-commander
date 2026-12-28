import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { logger, taskContext } from '../../infrastructure/logging/engineLogger'
import { recordTask } from '../../infrastructure/metrics/engineMetrics'
import { countBattle } from '../../infrastructure/metrics/engineStats'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { ConquestLanding } from '../tasks/conquest'
import createContinueExplorationTask from '../tasks/factories/createContinueExplorationTask'
import { Arrival, settleArrival } from '../tasks/fleetArrival'
import { recordTaskFailure, Transaction } from '../tasks/taskExecutor'
import {
  attacks,
  BattleTrigger,
  lostBonusUnits,
  PlanetBattle,
  resolvePlanetBattle,
  settlePlanetBattle
} from './planetBattle'
import { ArrivalPhaseTask, Completion, loadPlanetVisits, PlanetVisit } from './planetVisits'
import { loadBattleForces, observing } from './prepareForces'
import { produceForNeutralPlanets, produceForPlayers } from './processResourceProduction'
import settleConquests from './settleConquests'
import updatePerks from './updatePerks'

// Read and settle the entire arrival phase in one transaction. A retry rebuilds
// the batch from pending tasks and current fleets before applying any effects.
// Returns the continuations of the automatic explorations, due in the same second.
export default async function processArrivals(
  tasks: ArrivalPhaseTask[],
  second: number,
  transact: Transaction
): Promise<ITaskDocument[]> {
  if (!tasks.length) {
    return []
  }
  const started = Date.now()
  let attempts = 0
  let pending = tasks

  // A failure affects the whole batch. Log only after transaction retries are exhausted.
  const { completions, battles, continuations } = await transact(async () => {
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
    countBattle(
      result.players.length,
      result.stacks.reduce((units, { initial }) => units + initial, 0)
    )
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
  return continuations
}

async function settleArrivals(tasks: ArrivalPhaseTask[], second: number) {
  const { arrivals, visits, rejected } = await loadPlanetVisits(tasks)
  // Landing changes the fleets, so select them by their state before it.
  const probes = arrivals.filter(observing)
  const automaticReturns = arrivals.filter(({ fleet }) => fleet.isReturning && fleet.isAutomatic)
  const continuations: ITaskDocument[] = []
  for (const { task, fleet } of automaticReturns) {
    const continuation = createContinueExplorationTask(task, fleet, second)
    continuations.push(await taskRepository.saveTask(continuation))
  }
  const disputed = visits.filter(findBattleTrigger)

  // These tasks have no playerId in the earlier production phase. Include the owners at risk and
  // the neutral planets, so their stock is current before it is looted or transferred.
  const involved = new Set(arrivals.map(({ fleet }) => fleet.playerId))
  for (const { planet } of disputed) {
    if (planet.ownerId) {
      involved.add(planet.ownerId)
    }
  }
  await produceForPlayers([...involved], second)
  await produceForNeutralPlanets(
    disputed.map(({ planet }) => planet),
    second
  )

  const battles = await resolveBattles(disputed, [...involved], second)
  const landingsByPlanetId = findConquestLandings(visits)
  for (const battle of battles.values()) {
    await settlePlanetBattle(battle)
  }
  for (const arrival of arrivals) {
    if (!probes.includes(arrival) && !battles.has(String(arrival.toPlanet._id))) {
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
  for (const arrival of probes) {
    await settleArrival(arrival, second)
  }

  const processed: Completion[] = [
    ...arrivals.map(({ task }) => ({ task })),
    ...visits.flatMap(({ expiring }) => expiring.map((task) => ({ task })))
  ]
  return {
    completions: [...rejected, ...processed],
    battles: [...battles.values()],
    continuations
  }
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
  const presenceByPlanetId = await loadBattleForces(
    visits.map(({ planetId }) => planetId),
    involved
  )
  for (const visit of visits) {
    const presence = presenceByPlanetId.get(visit.planetId)!
    const trigger = findBattleTrigger(visit)
    if (trigger) {
      const battle = resolvePlanetBattle(visit.arrivals, trigger, second, presence)
      battles.set(visit.planetId, battle)
    }
  }
  return battles
}

// Active conquests are always valid here: departures, battles and alliance changes cancel the
// others. So every expiry causes its final battle.
function findBattleTrigger(visit: PlanetVisit): BattleTrigger | null {
  const { planet, expiring } = visit
  const hostile = findHostileArrival(visit)
  const task = hostile?.task ?? expiring[0]
  if (!task) {
    return null
  }
  const threatensOwner = expiring.length > 0 || (!!hostile && attacks(hostile))
  return {
    taskId: String(task._id),
    planet,
    attackedOwner: threatensOwner ? planet.ownerId : null
  }
}

// Keep the original manifests: landing merges the fleets and battles reduce them.
function findConquestLandings(visits: PlanetVisit[]) {
  const landingsByPlanetId = new Map<string, ConquestLanding[]>()
  for (const { planetId, arrivals } of visits) {
    const landings = arrivals.filter(conquers).map(({ task, fleet }) => {
      const { playerId, fleetType, units, resources, fromPlanet, toPlanet } = fleet
      return {
        task,
        fleet: { playerId, fleetType, units, resources, fromPlanet, toPlanet }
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
      errorDetails: error?.message ?? null,
      result: error ? undefined : task.result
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
  recordTask(task.type, error ? 'rejected' : 'processed', context.lagMs, durationMs, attempts)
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
