import GameEngineError from '../../domain/errors/GameEngineError'
import { FinishFleetTaskType } from '../../domain/types/ITask'
import { logger, taskContext } from '../../infrastructure/logging/engineLogger'
import { recordTask } from '../../infrastructure/metrics/engineMetrics'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { Arrival, loadArrival, settleArrival } from '../tasks/fleetArrival'
import { recordTaskFailure, Transaction } from '../tasks/taskExecutor'
import {
  attacks,
  BattleTrigger,
  lostBonusUnits,
  resolvePlanetBattle,
  settlePlanetBattle
} from './planetBattle'
import { loadBattleForces, observing } from './prepareForces'
import { produceForPlayers } from './processResourceProduction'
import updatePerks from './updatePerks'

type ArrivalTask = ITaskTypeDocument<FinishFleetTaskType>
type Completion = { task: ArrivalTask; error?: GameEngineError }

// Read and settle the entire arrival phase in one transaction. A retry rebuilds
// the batch from pending tasks and current fleets before applying any effects.
export default async function processArrivals(
  tasks: ArrivalTask[],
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
    pending = (await taskRepository.findPendingByIds(tasks.map((t) => t._id))) as ArrivalTask[]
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

async function settleArrivals(tasks: ArrivalTask[], second: number) {
  const { arrivals, rejected } = await loadArrivals(tasks)
  const arrivalsByPlanetId = groupByPlanet(arrivals)
  const triggers = findBattleTriggers(arrivalsByPlanetId)

  // Finish tasks have no playerId in the earlier production phase. Include
  // attacked owners so the stock used for loot is current before settlement.
  const involved = new Set(arrivals.map(({ fleet }) => fleet.playerId))
  for (const { planet } of triggers.values()) {
    if (planet.ownerId) {
      involved.add(planet.ownerId)
    }
  }
  await produceForPlayers([...involved], second)

  const battles = await resolveBattles(arrivalsByPlanetId, triggers, [...involved], second)
  for (const battle of battles) {
    await settlePlanetBattle(battle)
  }
  for (const arrival of arrivals) {
    if (!observing(arrival) && !triggers.has(String(arrival.toPlanet._id))) {
      await settleArrival(arrival, second)
    }
  }
  for (const battle of battles) {
    for (const [playerId, units] of lostBonusUnits(battle)) {
      await updatePerks(playerId, units, second)
    }
  }
  // Probes report the outcome of the second.
  for (const arrival of arrivals.filter(observing)) {
    await settleArrival(arrival, second)
  }

  const completions: Completion[] = [...rejected, ...arrivals.map(({ task }) => ({ task }))]
  return { completions, battles }
}

// An invalid arrival is rejected alone. The rest of the batch continues.
async function loadArrivals(tasks: ArrivalTask[]) {
  const fleets = await fleetRepository.findArrivingFleets(tasks.map((task) => task.data.fleetId))
  // A retry starts with fresh player data. Same-owner arrivals share the opening state.
  const senders = new Set([...fleets.values()].map((fleet) => fleet.playerId))
  const playersById = await playerRepository.findFlightPlayers([...senders])
  const arrivals: Arrival[] = []
  const rejected: Completion[] = []
  for (const task of tasks) {
    try {
      const fleet = fleets.get(task.data.fleetId.toLowerCase())
      arrivals.push(loadArrival(task, fleet, playersById))
    } catch (error) {
      if (!(error instanceof GameEngineError)) {
        throw error
      }
      rejected.push({ task, error })
    }
  }
  return { arrivals, rejected }
}

function groupByPlanet(arrivals: Arrival[]) {
  const byPlanetId = new Map<string, Arrival[]>()
  for (const arrival of arrivals) {
    const planetId = String(arrival.toPlanet._id)
    const group = byPlanetId.get(planetId) ?? []
    group.push(arrival)
    byPlanetId.set(planetId, group)
  }
  return byPlanetId
}

// At most one battle per planet: every arrival of the second joins it.
function findBattleTriggers(arrivalsByPlanetId: Map<string, Arrival[]>) {
  const triggers = new Map<string, BattleTrigger>()
  for (const [planetId, arrivals] of arrivalsByPlanetId) {
    const hostile = arrivals.find((arrival) => attacks(arrival) || claimsNeutralPlanet(arrival))
    if (hostile) {
      triggers.set(planetId, {
        taskId: String(hostile.task._id),
        planet: hostile.toPlanet,
        attackedOwner: attacks(hostile) ? hostile.toPlanet.ownerId : null
      })
    }
  }
  return triggers
}

function claimsNeutralPlanet({ fleet, toPlanet }: Arrival) {
  return !fleet.isReturning && fleet.fleetType === 'COLONIZE_FLEET_TYPE' && !toPlanet.ownerId
}

// Resolve every battle from the same opening state before settling any of them.
async function resolveBattles(
  arrivalsByPlanetId: Map<string, Arrival[]>,
  triggers: Map<string, BattleTrigger>,
  involved: string[],
  second: number
) {
  if (!triggers.size) {
    return []
  }
  const planetIds = [...triggers.keys()].sort()
  const presence = await loadBattleForces(planetIds, involved)
  return planetIds.map((id) =>
    resolvePlanetBattle(arrivalsByPlanetId.get(id)!, triggers.get(id)!, second, presence.get(id)!)
  )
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
