import prepareForces, { observing, loadBattleForces, BattleForces } from './prepareForces'
import survivorsBySource from '../../domain/combat/survivorsBySource'
import { applyFleetFit } from '../tasks/fleetStation'
import shareLoot from '../../domain/fleets/shareLoot'
import getFleetResourceCapacity from '../../domain/fleets/getFleetResourceCapacity'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import { battleArchive } from '../../infrastructure/mongodb/repositories/battleReportRepository'
import { createHash } from 'node:crypto'
import resolveBattle, { BattleReport } from '../../domain/combat/resolveBattle'
import GameEngineError from '../../domain/errors/GameEngineError'
import { FinishFleetTaskType } from '../../domain/types/ITask'
import { recordTask } from '../../infrastructure/metrics/engineMetrics'
import { logger, taskContext } from '../../infrastructure/logging/engineLogger'
import MessageModel from '../../infrastructure/mongodb/models/MessageModel'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import PointModel from '../../infrastructure/mongodb/models/PointModel'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { IUnitDocument } from '../../infrastructure/mongodb/models/UnitModel'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { Arrival, loadArrival, settleArrival, unloadTransport } from '../tasks/fleetArrival'
import { recordTaskFailure, Transaction } from '../tasks/taskExecutor'
import upgradeBonus from '../../domain/bonus/upgradeBonus'
import hasBonus from '../../domain/shared/hasBonus'
import { produceForPlayers } from './processResourceProduction'
import getTotalAmountOfUnits from '../../domain/units/getTotalAmountOfUnits'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'

type Finish = ITaskTypeDocument<FinishFleetTaskType>
const colonizes = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'COLONIZE_FLEET_TYPE'
const attacks = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'ATTACK_FLEET_TYPE'

// Only sender-specific messages carry the individual shares.
function allocateLoot(
  planet: Arrival['toPlanet'],
  inbound: Arrival[],
  winner: string | null,
  ownerSide: string | null | undefined,
  sideByPlayerId: Map<string, string>
) {
  const winners: Arrival[] = []
  for (const arrival of inbound) {
    const { fleet, player } = arrival
    if (!attacks(arrival) || fleet.isFinished) {
      continue
    }
    const side = sideByPlayerId.get(fleet.playerId) ?? player.user.username
    if (side === winner && side !== ownerSide) {
      winners.push(arrival)
    }
  }

  const freeCapacity = winners.map(({ fleet, player }) => {
    const capacity = getFleetResourceCapacity(fleet.units, player.perks)
    return Math.max(0, capacity - fleet.resources)
  })
  const shares = shareLoot(planet.resources, freeCapacity)
  const loot = new Map<string, { origin: string; resources: number }[]>()
  for (const [index, { fleet, fromPlanet }] of winners.entries()) {
    fleet.resources += shares[index]
    const entries = loot.get(fleet.playerId) ?? []
    entries.push({ origin: fromPlanet.name, resources: shares[index] })
    loot.set(fleet.playerId, entries)
  }
  const totalLoot = shares.reduce((sum, n) => sum + n, 0)
  planet.resources -= totalLoot

  return { loot, totalLoot }
}

function battleTrigger(arrivals: Arrival[]) {
  return arrivals.find(
    (arrival) => attacks(arrival) || (colonizes(arrival) && !arrival.toPlanet.ownerId)
  )
}

async function encounter(
  arrivals: Arrival[],
  trigger: Arrival,
  second: number,
  presence: BattleForces
) {
  const { task, toPlanet } = trigger
  const id = String(toPlanet._id)
  const owner = toPlanet.ownerId
  const attackedOwner = attacks(trigger) ? owner : null
  const {
    fleets,
    inbound,
    stationed,
    forces,
    playerIdByName,
    catalog,
    observers,
    sideByPlayerId,
    ownerSide
  } = prepareForces(arrivals, trigger, second, presence)
  const seed = createHash('sha256').update([id, second, task._id].join('/')).digest().readUInt32LE()
  const archive = battleArchive()
  const result = resolveBattle(forces, seed, archive.record)
  const report: BattleReport = {
    planet: toPlanet.name,
    coordinates: toPlanet.coordinates,
    second,
    observers,
    claims: [],
    result
  }
  const losses = new Map<string, Set<IUnitDocument>>()
  for (const stack of result.stacks) {
    const unit = catalog.get(stack.unit.name)!
    const playerId = playerIdByName.get(stack.player)
    if (playerId && stack.alive < stack.initial && hasBonus(unit.bonus)) {
      const units = losses.get(playerId) ?? new Set<IUnitDocument>()
      units.add(unit)
      losses.set(playerId, units)
    }
  }

  async function applyLosses() {
    const survivors = survivorsBySource(result.stacks)
    for (const [index, garrison] of stationed.entries()) {
      const units = survivors(garrison.units, 'surface-' + index)
      // A missing populated owner is null. Preserve its original reference.
      await garrison.updateOne({ $set: { units } })
    }
    const planet = await planetRepository.findPlanetById(id)
    if (!planet) {
      throw new GameEngineError('INVALID_TO_PLANET')
    }
    planet.lastBattleAt = second

    // Fit each manifest separately before any deposits, loot or merging.
    for (const { fleet, player, source } of fleets) {
      const original = fleet.units
      fleet.units = survivors(original, source)
      const wasStationed = fleet.isStationed
      const endsHere = fleet.isReturning || fleet.fleetType === 'DEPLOY_FLEET_TYPE'
      const staysInOrbit = wasStationed || (endsHere && owner !== fleet.playerId)
      const mode = staysInOrbit ? 'orbit' : 'flight'
      await applyFleetFit(fleet, planet, { player, second, mode, original })
      if (wasStationed) {
        await fleet.save()
      }
    }
    return planet
  }

  async function settleMissions() {
    for (const arrival of inbound) {
      const colonizer = await settleArrival(arrival, second, result)
      if (colonizer) {
        report.claims.push(colonizer)
      }
    }
  }

  async function awardPoints() {
    for (const award of result.awards) {
      const playerId = playerIdByName.get(award.player)
      if (!playerId) {
        continue
      }
      await new PointModel({
        type: 'Battle',
        second,
        points: award.points,
        playerId,
        taskId: String(task._id),
        sourceName: award.unit,
        sourceId: String(catalog.get(award.unit)!._id)
      }).save()
    }
  }

  async function deliverReports({ loot, totalLoot }: ReturnType<typeof allocateLoot>) {
    const recipients = new Set(playerIdByName.values())
    // Include the owner in archive retention without creating a combatant.
    if (attackedOwner) {
      recipients.add(attackedOwner)
    }
    const data = await archive.save(report, recipients.size)
    for (const playerId of recipients) {
      await new MessageModel({
        type: 'BATTLE_REPORT_MESSAGE',
        data: {
          ...data,
          loot: loot.get(playerId),
          resourcesLost: playerId === attackedOwner ? totalLoot : undefined
        },
        playerId,
        createdAt: second
      }).save()
    }
  }

  async function settle() {
    const planet = await applyLosses()
    for (const { fleet } of inbound) {
      unloadTransport(fleet, planet)
    }
    const loot = allocateLoot(planet, inbound, result.winner, ownerSide, sideByPlayerId)
    await planet.save()
    await settleMissions()
    await awardPoints()
    await deliverReports(loot)
  }

  return { id, report, losses, settle }
}

// Include units in transit when rebuilding a perk after a casualty.
async function updatePerks(playerId: string, units: Set<IUnitDocument>, second: number) {
  await produceForPlayers([playerId], second)
  const player = await PlayerModel.findById(playerId).orFail()
  const garrisons = await playerUnitsRepository.findPlayerUnits(playerId)
  const flights = await fleetRepository.findFleetsByPlayerId(playerId)
  for (const unit of units) {
    const count = getTotalAmountOfUnits([...garrisons, ...flights], unit)
    const perk = player.perks.find((p) => p.type === 'Unit' && p.sourceId === String(unit._id))
    if (perk) {
      if (count) {
        perk.bonus = upgradeBonus(unit.bonus, count)
      } else {
        player.perks = player.perks.filter((p) => p !== perk)
      }
    }
  }
  await player.save()
}

// Read and settle the entire arrival phase in one transaction. A retry rebuilds
// the batch from pending tasks and current fleets before applying any effects.
export default async function processArrivals(
  tasks: Finish[],
  second: number,
  transact: Transaction
) {
  if (!tasks.length) {
    return
  }
  const started = Date.now()
  let attempts = 0
  let pending = tasks

  async function settleBatch() {
    attempts++
    const completed: { task: Finish; error?: GameEngineError }[] = []
    pending = await getTaskModel<FinishFleetTaskType>()
      .find({
        _id: { $in: tasks.map((t) => t._id) },
        type: 'FINISH_FLEET_UNITS_TASK',
        status: 'PENDING'
      })
      .sort({ _id: 1 })
    const arrivals: Arrival[] = []
    async function complete(task: Finish, error?: GameEngineError) {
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
      completed.push({ task, error })
    }
    const fleets = await fleetRepository.findArrivingFleets(
      pending.map((task) => task.data.fleetId)
    )
    // A retry starts with fresh player data. Same-owner arrivals share the opening state.
    const ownerIds = new Set([...fleets.values()].map((fleet) => fleet.playerId))
    const playersById = await playerRepository.findFlightPlayers([...ownerIds])
    for (const task of pending) {
      try {
        const fleet = fleets.get(task.data.fleetId.toLowerCase())
        arrivals.push(loadArrival(task, fleet, playersById))
      } catch (error) {
        if (!(error instanceof GameEngineError)) {
          throw error
        }
        await complete(task, error)
      }
    }

    // Finish tasks have no playerId in the earlier production phase. Include
    // attacked owners so the stock used for loot is current before settlement.
    const productionOwners = new Set(arrivals.map(({ fleet }) => fleet.playerId))

    const byPlanet = new Map<string, Arrival[]>()
    for (const arrival of arrivals) {
      const id = String(arrival.toPlanet._id)
      const group = byPlanet.get(id) ?? []
      group.push(arrival)
      byPlanet.set(id, group)
    }
    const triggers = new Map<string, Arrival>()
    for (const [id, group] of byPlanet) {
      const trigger = battleTrigger(group)
      if (trigger) {
        triggers.set(id, trigger)
        if (trigger.toPlanet.ownerId) {
          productionOwners.add(trigger.toPlanet.ownerId)
        }
      }
    }
    await produceForPlayers([...productionOwners], second)
    const battles = []
    if (triggers.size) {
      const ids = [...triggers.keys()].sort()
      const presence = await loadBattleForces(ids, [...productionOwners])
      for (const id of ids) {
        battles.push(
          await encounter(byPlanet.get(id)!, triggers.get(id)!, second, presence.get(id)!)
        )
      }
    }
    for (const battle of battles) {
      await battle.settle()
    }
    for (const arrival of arrivals) {
      if (!observing(arrival) && !triggers.has(String(arrival.toPlanet._id))) {
        await settleArrival(arrival, second)
      }
    }
    for (const battle of battles) {
      for (const [playerId, units] of battle.losses) {
        await updatePerks(playerId, units, second)
      }
    }
    for (const arrival of arrivals) {
      if (observing(arrival)) {
        await settleArrival(arrival, second)
      }
      await complete(arrival.task)
    }
    return {
      completed,
      battles: battles.map(({ id, report }) => ({
        planetId: id,
        rounds: report.result.rounds.length,
        outcome: report.result.reason,
        players: report.result.players.length
      }))
    }
  }

  // A failure affects the whole batch. Log only after transaction retries are exhausted.
  const stats = await transact(settleBatch).catch((error: unknown) => {
    const durationMs = Date.now() - started
    for (const task of pending) {
      recordTaskFailure(taskContext(task, second), error, 'arrival_batch', durationMs, attempts)
    }
    throw error
  })
  for (const { task, error } of stats.completed) {
    const context = taskContext(task, second)
    const durationMs = Date.now() - started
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
  for (const entry of stats.battles) {
    logger.info({ event: 'battle_settled', second, ...entry, durationMs: Date.now() - started })
  }
}
