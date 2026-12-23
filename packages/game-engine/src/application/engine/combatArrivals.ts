import prepareForces, { observing } from './prepareForces'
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
import {
  Arrival,
  loadArrival,
  settleArrival,
  unloadTransport
} from '../tasks/processFinishFleetTask'
import { Transaction } from '../tasks/taskExecutor'
import upgradeBonus from '../../domain/bonus/upgradeBonus'
import hasBonus from '../../domain/shared/hasBonus'
import { produceForPlayer } from './processResourceProduction'
import getTotalAmountOfUnits from '../../domain/units/getTotalAmountOfUnits'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'

type Finish = ITaskTypeDocument<FinishFleetTaskType>
const colonizes = (task: Finish) =>
  !task.data.isReturning && task.data.fleetType === 'COLONIZE_FLEET_TYPE'
const attacks = (task: Finish) =>
  !task.data.isReturning && task.data.fleetType === 'ATTACK_FLEET_TYPE'
const triggers = (task: Finish) => attacks(task) || colonizes(task)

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
    const { task, fleet, player } = arrival
    if (!attacks(task) || fleet.isFinished) {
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

async function encounter(arrivals: Arrival[], second: number) {
  const trigger = arrivals.find(
    (arrival) => attacks(arrival.task) || (colonizes(arrival.task) && !arrival.toPlanet.ownerId)
  )
  if (!trigger) {
    return
  }
  const { task, toPlanet } = trigger
  const id = String(toPlanet._id)
  const owner = toPlanet.ownerId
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
  } = await prepareForces(arrivals, trigger, second)
  const seed = createHash('sha256')
    .update([task.universeId, id, second, task._id].join('/'))
    .digest()
    .readUInt32LE()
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
    // Re-read ownership, colony slots and stock after each preceding mission.
    for (const arrival of inbound) {
      const current = await loadArrival(arrival.task)
      // Keep this fleet’s casualties, cargo and loot until settlement saves them.
      await settleArrival({ ...current, fleet: arrival.fleet }, second, result)
      if (
        colonizes(arrival.task) &&
        !owner &&
        current.toPlanet.ownerId === arrival.fleet.playerId &&
        !report.claims.length
      ) {
        report.claims.push(arrival.player.user.username)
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
    const attackedOwner = attacks(task) ? owner : null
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
        universeId: task.universeId,
        createdAt: second
      }).save()
    }
  }

  async function settle() {
    if (owner) {
      await produceForPlayer(owner, task.universeId, second)
    }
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
async function updatePerks(
  playerId: string,
  units: Set<IUnitDocument>,
  second: number,
  universeId: string
) {
  await produceForPlayer(playerId, universeId, second)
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

// All destinations that can trigger combat share a snapshot and commit. A retry
// re-reads pending tasks and reconstructs every mutable document in the callback.
export default async function combatArrivals(
  tasks: Finish[],
  second: number,
  transact: Transaction
) {
  const planets = new Set(tasks.filter(triggers).map((t) => t.data.toPlanetId))
  const selected = tasks.filter((t) => planets.has(t.data.toPlanetId))
  if (!selected.length) {
    return planets
  }
  const started = Date.now()
  let attempts = 0
  const stats = await transact(async () => {
    attempts++
    const completed: { task: Finish; error?: GameEngineError }[] = []
    const pending = await getTaskModel<FinishFleetTaskType>()
      .find({
        _id: { $in: selected.map((t) => t._id) },
        universeId: selected[0].universeId,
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
    for (const task of pending) {
      try {
        arrivals.push(await loadArrival(task))
      } catch (error) {
        if (!(error instanceof GameEngineError)) {
          throw error
        }
        await complete(task, error)
      }
    }
    const battles = []
    const fought = new Set<string>()
    for (const id of [...planets].sort()) {
      const battle = await encounter(
        arrivals.filter((arrival) => arrival.task.data.toPlanetId === id),
        second
      )
      if (battle) {
        battles.push(battle)
        fought.add(id)
      }
    }
    for (const battle of battles) {
      await battle.settle()
    }
    for (const arrival of arrivals) {
      if (!observing(arrival) && !fought.has(arrival.task.data.toPlanetId)) {
        await settleArrival(await loadArrival(arrival.task), second)
      }
    }
    for (const battle of battles) {
      for (const [playerId, units] of battle.losses) {
        await updatePerks(playerId, units, second, selected[0].universeId)
      }
    }
    for (const arrival of arrivals) {
      if (observing(arrival)) {
        await settleArrival(await loadArrival(arrival.task), second)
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
  return planets
}
