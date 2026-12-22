import shareLoot from '../../domain/fleets/shareLoot'
import getFleetResourceCapacity from '../../domain/fleets/getFleetResourceCapacity'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import Alliance from '../../infrastructure/mongodb/models/AllianceModel'
import { battleArchive } from '../../infrastructure/mongodb/repositories/battleReportRepository'
import { createHash } from 'node:crypto'
import { combatUnit, Force } from '../../domain/combat/combat'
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
import independentGarrison from '../../domain/units/independentGarrison'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import {
  Arrival,
  loadArrival,
  settleArrival,
  PlannedReturn,
  returnFleet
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
const observing = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'EXPLORE_FLEET_TYPE'

async function encounter(arrivals: Arrival[], second: number) {
  const trigger = arrivals.find(
    (a) => attacks(a.task) || (colonizes(a.task) && !a.toPlanet.ownerId)
  )
  if (!trigger) {
    return
  }
  const { task, toPlanet } = trigger
  const id = String(toPlanet._id)
  const owner = toPlanet.ownerId
  const rejected = (a: Arrival) => owner && colonizes(a.task)
  const stationed = await playerUnitsRepository.findUnitsInThePlanet(id)
  const forces: Force[] = []
  const players = new Map<string, string>()
  const catalog = new Map<string, IUnitDocument>()
  const observers: BattleReport['observers'] = []
  type Entries = Arrival['fleet']['units']
  function join(
    index: number,
    player: Pick<Arrival['player'], 'user' | '_id' | 'perks'> | null,
    entries: Entries,
    landing: boolean
  ) {
    const name = player?.user.username ?? independentGarrison(index)
    const units = entries
      .filter((u) => u.amount > 0)
      .map(({ unit, amount }) => {
        catalog.set(unit.name, unit)
        return { unit: combatUnit(unit), amount }
      })
    if (units.length) {
      if (player) {
        players.set(name, String(player._id))
      }
      forces.push({
        source: (landing ? 'F' : 'G') + index,
        player: name,
        side: name,
        landing,
        bonuses: player?.perks.map((p) => p.bonus ?? {}) ?? [],
        units
      })
    }
  }
  for (const [index, g] of stationed.entries()) {
    join(index, g.player, g.units, false)
  }
  for (const [index, a] of arrivals.entries()) {
    if (observing(a)) {
      const name = a.player.user.username
      players.set(name, a.fleet.playerId)
      observers.push({ player: name, probe: a.fleet.units[0].unit.name })
    } else if (!rejected(a)) {
      join(index, a.player, a.fleet.units, true)
    }
  }
  const alliances = await Alliance.find({
    universeId: task.universeId,
    members: { $in: [...players.values()] }
  }).select('name members')
  const sides = new Map(
    alliances.flatMap((a) => a.members.map((id) => [id, '[' + a.name + ']'] as const))
  )
  for (const force of forces) {
    force.side = sides.get(players.get(force.player) ?? '') ?? force.player
  }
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
    const playerId = players.get(stack.player)
    if (playerId && stack.alive < stack.initial && hasBonus(unit.bonus)) {
      const units = losses.get(playerId) ?? new Set<IUnitDocument>()
      units.add(unit)
      losses.set(playerId, units)
    }
  }
  function survivors(entries: Entries, source: string) {
    return entries.flatMap(({ unit }) => {
      const alive = result.stacks
        .find((s) => s.unit.name === unit.name && s.origins.some((o) => o.source === source))
        ?.origins.find((o) => o.source === source)?.alive
      return alive ? [{ unit, amount: alive }] : []
    })
  }
  return {
    id,
    report,
    losses,
    async settle() {
      if (owner) {
        await produceForPlayer(owner, task.universeId, second)
      }
      toPlanet.lastBattleAt = second
      await toPlanet.save()
      for (const [index, g] of stationed.entries()) {
        const units = survivors(g.units, 'G' + index)
        // A missing populated owner is null. Preserve its original reference.
        await g.updateOne({ $set: { units } })
      }
      const returns: PlannedReturn[] = []
      for (const [index, a] of arrivals.entries()) {
        if (observing(a)) {
          continue
        }
        if (rejected(a)) {
          await settleArrival(await loadArrival(a.task), second)
          continue
        }
        a.fleet.units = survivors(a.fleet.units, 'F' + index)
        // Use fresh ownership, stock and colony slots after every prior landing.
        const current = await loadArrival(a.task)
        const sender = a.fleet.playerId
        const side = sides.get(sender) ?? a.player.user.username
        const friendly =
          owner && (owner === sender || (sides.has(sender) && sides.get(owner) === side))
        const eligible = attacks(a.task) && !friendly && result.winner === side
        await settleArrival(
          { ...current, fleet: a.fleet },
          second,
          result,
          eligible ? returns : undefined
        )
        if (
          colonizes(a.task) &&
          current.toPlanet.ownerId === a.fleet.playerId &&
          !report.claims.length
        ) {
          report.claims.push(a.player.user.username)
        }
      }
      // Loot belongs to private inbox entries, outside the shared battle archive.
      const loot = new Map<string, { origin: string; resources: number }[]>()
      let totalLoot = 0
      // Include cargo deposited by every arrival before dividing the common balance.
      if (returns.length) {
        const planet = await planetRepository.findPlanetById(id)
        if (!planet) {
          throw new GameEngineError('INVALID_TO_PLANET')
        }
        const shares = shareLoot(
          planet.resources,
          returns.map(({ fleet, player }) => getFleetResourceCapacity(fleet.units, player.perks))
        )
        for (const [index, plan] of returns.entries()) {
          totalLoot += shares[index]
          const sender = plan.fleet.playerId
          const entries = loot.get(sender) ?? []
          entries.push({ origin: plan.fromPlanet.name, resources: shares[index] })
          loot.set(sender, entries)
          await returnFleet(plan, shares[index])
        }
        planet.resources -= totalLoot
        await planet.save()
      }
      for (const award of result.awards) {
        const playerId = players.get(award.player)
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
      const recipients = new Set(players.values())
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
  }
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
        arrivals.filter((a) => a.task.data.toPlanetId === id),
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
    for (const a of arrivals) {
      if (!observing(a) && !fought.has(a.task.data.toPlanetId)) {
        await settleArrival(await loadArrival(a.task), second)
      }
    }
    for (const battle of battles) {
      for (const [playerId, units] of battle.losses) {
        await updatePerks(playerId, units, second, selected[0].universeId)
      }
    }
    for (const a of arrivals) {
      if (observing(a)) {
        await settleArrival(await loadArrival(a.task), second)
      }
      await complete(a.task)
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
