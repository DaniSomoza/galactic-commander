import surfaceControl from '../../domain/combat/surfaceControl'
import { adjustFleet } from '../tasks/fleetStation'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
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
const observing = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'EXPLORE_FLEET_TYPE'

// Only sender-specific messages carry the individual shares.
function allocateLoot(
  planet: Arrival['toPlanet'],
  inbound: Arrival[],
  winner: string | null,
  ownerSide: string | null | undefined,
  sides: Map<string, string>
) {
  const winners = inbound.filter((a) => {
    const side = sides.get(a.fleet.playerId) ?? a.player.user.username
    return attacks(a.task) && !a.fleet.isFinished && side === winner && side !== ownerSide
  })
  const shares = shareLoot(
    planet.resources,
    winners.map(({ fleet, player }) =>
      Math.max(0, getFleetResourceCapacity(fleet.units, player.perks) - fleet.resources)
    )
  )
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

type Entries = Arrival['fleet']['units']

async function prepareForces(arrivals: Arrival[], { task, toPlanet }: Arrival, second: number) {
  const id = String(toPlanet._id)
  const owner = toPlanet.ownerId
  const orbit = await fleetRepository.findOrbit(id)
  const stationed = await playerUnitsRepository.findUnitsInThePlanet(id)
  const forces: Force[] = []
  const players = new Map<string, string>()
  const catalog = new Map<string, IUnitDocument>()
  const observers: BattleReport['observers'] = []
  const presence = new Map<string, { id: string; stationedAt: number }>()
  function join(
    index: number,
    player: Pick<Arrival['player'], 'user' | '_id' | 'perks'> | null,
    entries: Entries,
    source: string,
    surface = false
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
        source,
        surface,
        player: name,
        side: name,
        landing: true,
        bonuses: player?.perks.map((p) => p.bonus ?? {}) ?? [],
        units
      })
    }
  }
  for (const [index, g] of stationed.entries()) {
    join(index, g.player, g.units, 'G' + index, true)
    presence.set('G' + index, { id: String(g._id), stationedAt: g.stationedAt ?? 0 })
  }
  const orbitPlayers = new Map<string, Arrival['player']>()
  for (const [index, fleet] of orbit.entries()) {
    const player = await playerRepository.findForFlight(fleet.playerId)
    if (player && player.universeId !== task.universeId) {
      throw new GameEngineError('INVALID_PLAYER')
    }
    if (player) {
      orbitPlayers.set(fleet.playerId, player)
    }
    // Match exploration's NPC numbering across surface and orbit.
    join(stationed.length + index, player, fleet.units, 'O' + index)
    presence.set('O' + index, { id: String(fleet._id), stationedAt: fleet.stationedAt ?? 0 })
  }
  for (const [index, a] of arrivals.entries()) {
    if (observing(a)) {
      const name = a.player.user.username
      players.set(name, a.fleet.playerId)
      observers.push({ player: name, probe: a.fleet.units[0].unit.name })
    } else {
      const local = a.fromPlanet._id.equals(a.toPlanet._id)
      const source = 'F' + index
      join(index, a.player, a.fleet.units, source, local && owner === a.fleet.playerId)
      if (local) {
        presence.set(source, {
          id: String(a.fleet._id),
          stationedAt: a.fleet.stationedAt ?? second
        })
      }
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
  // An absent owner still controls the surface, even with no units or allies here.
  const ownerSide = owner
    ? (sides.get(owner) ?? forces.find((f) => players.get(f.player) === owner)?.side)
    : null
  const controller = surfaceControl(
    ownerSide,
    forces.flatMap((force) => {
      const location = presence.get(force.source)
      if (!location || location.stationedAt >= second) {
        return []
      }
      const troops = force.units.reduce((n, u) => n + (u.unit.role === 'troop' ? u.amount : 0), 0)
      return [{ ...location, side: force.side, troops }]
    })
  )
  for (const force of forces) {
    force.landing = force.side !== controller
  }

  return { orbit, stationed, forces, players, catalog, observers, orbitPlayers, sides, ownerSide }
}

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
  const { orbit, stationed, forces, players, catalog, observers, orbitPlayers, sides, ownerSide } =
    await prepareForces(arrivals, trigger, second)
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

      for (const [index, g] of stationed.entries()) {
        const units = survivors(g.units, 'G' + index)
        // A missing populated owner is null. Preserve its original reference.
        await g.updateOne({ $set: { units } })
      }
      const planet = await planetRepository.findPlanetById(id)
      if (!planet) {
        throw new GameEngineError('INVALID_TO_PLANET')
      }
      planet.lastBattleAt = second
      const inbound = arrivals.filter((a) => !observing(a))

      // Each manifest loses its own casualties before any missions can merge.
      for (const [index, fleet] of orbit.entries()) {
        fleet.units = survivors(fleet.units, 'O' + index)
        await adjustFleet(fleet, planet, orbitPlayers.get(fleet.playerId), second, 'orbit')
        await fleet.save()
      }
      for (const [index, a] of arrivals.entries()) {
        if (observing(a)) {
          continue
        }
        const original = a.fleet.units
        a.fleet.units = survivors(original, 'F' + index)
        const parking =
          owner !== a.fleet.playerId &&
          (a.fleet.isReturning || a.fleet.fleetType === 'DEPLOY_FLEET_TYPE')
        await adjustFleet(a.fleet, planet, a.player, second, parking ? 'orbit' : 'flight', original)
      }
      for (const { fleet } of inbound) {
        unloadTransport(fleet, planet)
      }

      const { loot, totalLoot } = allocateLoot(planet, inbound, result.winner, ownerSide, sides)
      await planet.save()

      // Re-read ownership, colony slots and stock after each preceding mission.
      for (const a of inbound) {
        const current = await loadArrival(a.task)
        await settleArrival({ ...current, fleet: a.fleet }, second, result)
        if (
          colonizes(a.task) &&
          !owner &&
          current.toPlanet.ownerId === a.fleet.playerId &&
          !report.claims.length
        ) {
          report.claims.push(a.player.user.username)
        }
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
