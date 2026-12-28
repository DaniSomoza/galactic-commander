import { createHash } from 'node:crypto'
import resolveBattle, { BattleReport, BattleResult } from '../../domain/combat/resolveBattle'
import survivorsBySource from '../../domain/combat/survivorsBySource'
import GameEngineError from '../../domain/errors/GameEngineError'
import getFleetResourceCapacity from '../../domain/fleets/getFleetResourceCapacity'
import staysAtDestination from '../../domain/fleets/staysAtDestination'
import staysOnPlanet from '../../domain/fleets/staysOnPlanet'
import shareLoot from '../../domain/fleets/shareLoot'
import boardShips from '../../domain/fleets/boardShips'
import hasBonus from '../../domain/shared/hasBonus'
import MessageModel from '../../infrastructure/mongodb/models/MessageModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import PointModel from '../../infrastructure/mongodb/models/PointModel'
import { IUnitDocument } from '../../infrastructure/mongodb/models/UnitModel'
import { battleArchive } from '../../infrastructure/mongodb/repositories/battleReportRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import addTaskResult from '../tasks/addTaskResult'
import { Arrival, settleArrival, unloadTransport } from '../tasks/fleetArrival'
import { addSurface, applyFleetFit, stationShips } from '../tasks/fleetStation'
import prepareForces, { BattleForces } from './prepareForces'

export const attacks = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'ATTACK_FLEET_TYPE'

export type BattleTrigger = {
  taskId: string
  planet: IPlanetDocument
  // Receives the report even without units on the planet.
  attackedOwner: string | null
}

export type PlanetBattle = {
  trigger: BattleTrigger
  second: number
  sides: ReturnType<typeof prepareForces>
  archive: ReturnType<typeof battleArchive>
  result: BattleResult
}

type Loot = {
  byPlayerId: Map<string, { origin: string; resources: number }[]>
  total: number
}

// Computes the battle. Nothing is written until every battle of the second is resolved.
export function resolvePlanetBattle(
  arrivals: Arrival[],
  trigger: BattleTrigger,
  second: number,
  presence: BattleForces
): PlanetBattle {
  const { planet, taskId } = trigger
  const sides = prepareForces(arrivals, planet, second, presence)
  const seed = createHash('sha256')
    .update([String(planet._id), second, taskId].join('/'))
    .digest()
    .readUInt32LE()
  const archive = battleArchive()
  const result = resolveBattle(sides.forces, seed, archive.record)
  return { trigger, second, sides, archive, result }
}

export async function settlePlanetBattle(battle: PlanetBattle) {
  const { inbound } = battle.sides
  const planet = await applyCasualties(battle)
  for (const arrival of inbound) {
    unloadTransport(arrival, planet)
  }
  const loot = takeLoot(battle, planet)
  // After the loot: the captured ships do not add cargo space to it.
  await deliverCaptures(battle, planet)
  await planet.save()
  const claims = await settleMissions(battle)
  await awardPoints(battle)
  const { reportId } = await deliverReports(battle, loot, claims)
  recordOutcome(battle, reportId)
}

// For the task log of each player: how its fleet did in the battle.
function recordOutcome({ sides, result }: PlanetBattle, reportId: string) {
  for (const { task, fleet, player } of sides.inbound) {
    const side = sides.sideByPlayerId.get(fleet.playerId) ?? player.user.username
    const outcome = result.winner === side ? 'WON' : 'LOST'
    addTaskResult(task, { reportId, battle: result.winner === null ? 'DRAW' : outcome })
  }
}

// Everybody alive at the end of the battle, including those who go home afterwards.
export function battleSurvivors({ sides, result }: PlanetBattle) {
  return result.stacks.map(({ player, unit, alive }) => ({
    playerId: sides.playerIdByName.get(player) ?? null,
    units: [{ unit: sides.catalog.get(unit.name)!, amount: alive }]
  }))
}

// Units with a bonus lost by each player: their perks must be rebuilt.
export function lostBonusUnits({ result, sides }: PlanetBattle) {
  const losses = new Map<string, Set<IUnitDocument>>()
  for (const stack of result.stacks) {
    const unit = sides.catalog.get(stack.unit.name)!
    const playerId = sides.playerIdByName.get(stack.player)
    if (playerId && stack.alive < stack.initial && hasBonus(unit.bonus)) {
      const units = losses.get(playerId) ?? new Set<IUnitDocument>()
      units.add(unit)
      losses.set(playerId, units)
    }
  }
  return losses
}

async function applyCasualties({ trigger, second, sides, result }: PlanetBattle) {
  const survivors = survivorsBySource(result.stacks)
  for (const [index, garrison] of sides.stationed.entries()) {
    const units = survivors(garrison.units, 'surface-' + index)
    // A missing populated owner is null. Preserve its original reference.
    await garrison.updateOne({ $set: { units } })
  }
  const planet = await planetRepository.findPlanetById(String(trigger.planet._id))
  if (!planet) {
    throw new GameEngineError('INVALID_TO_PLANET')
  }
  planet.lastBattleAt = second

  // Fit each manifest separately before any deposits, loot or merging.
  for (const { fleet, player, source } of sides.fleets) {
    const original = fleet.units
    const alive = survivors(original, source)
    fleet.units = alive
    const wasStationed = fleet.isStationed
    const endsHere = fleet.isReturning || staysAtDestination(fleet.fleetType)
    const staysInOrbit = wasStationed || (endsHere && trigger.planet.ownerId !== fleet.playerId)
    const mode = staysInOrbit ? 'orbit' : 'flight'
    const landed = await applyFleetFit(fleet, planet, { player, second, mode, original })
    const arrival = sides.inbound.find((inbound) => inbound.fleet === fleet)
    if (arrival) {
      addTaskResult(arrival.task, {
        losses: countLosses(original, alive),
        landed: landed.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
      })
      // a finished fleet can have survivors: all of them landed
      if (fleet.isFinished) {
        addTaskResult(arrival.task, { fate: alive.length ? 'LANDED' : 'DESTROYED' })
      }
    }
    if (wasStationed) {
      await fleet.save()
    }
  }
  return planet
}

// The owner of the planet keeps the captured ships there. The others take them in their fleets, first
// in the ones that leave. The fighters use the free places of all of them, and the rest stay on the
// planet, to not slow down any fleet.
async function deliverCaptures({ sides, result, second }: PlanetBattle, planet: IPlanetDocument) {
  const capturesByPlayerId = new Map<string, Arrival['fleet']['units']>()
  for (const { player, unit, amount } of result.captures) {
    // Only players have the bonus, never the independent garrisons.
    const playerId = sides.playerIdByName.get(player)!
    const captured = capturesByPlayerId.get(playerId) ?? []
    captured.push({ unit: sides.catalog.get(unit)!, amount })
    capturesByPlayerId.set(playerId, captured)
  }

  for (const [playerId, captured] of capturesByPlayerId) {
    if (planet.ownerId === playerId) {
      await addSurface(planet, playerId, captured, second)
      continue
    }
    const fleets = findFleetsToBoard(sides.fleets, playerId)
    if (!fleets.length) {
      await stationShips(planet, playerId, captured, second)
      continue
    }
    let remaining = captured
    for (const fleet of fleets) {
      if (!remaining.length) {
        break
      }
      const { aboard, left } = boardShips(fleet.units, remaining)
      fleet.units = aboard
      remaining = left
      // The fleets that have just arrived are saved when their missions are settled.
      if (fleet.isStationed) {
        await fleet.save()
      }
    }
    await addSurface(planet, playerId, remaining, second)
  }
}

// The surviving fleets of the player: first the ones that return to another planet.
function findFleetsToBoard(fleets: PlanetBattle['sides']['fleets'], playerId: string) {
  const survivors = fleets
    .map(({ fleet }) => fleet)
    .filter((fleet) => fleet.playerId === playerId && !fleet.isFinished)
  const leaving = survivors.filter((fleet) => !staysOnPlanet(fleet))
  const staying = survivors.filter(staysOnPlanet)
  return [...leaving, ...staying]
}

function countLosses(original: Arrival['fleet']['units'], survivors: Arrival['fleet']['units']) {
  return original.flatMap(({ unit, amount }) => {
    const alive = survivors.find((survivor) => survivor.unit.name === unit.name)?.amount ?? 0
    return alive < amount ? [{ unitName: unit.name, amount: amount - alive }] : []
  })
}

// Only sender-specific messages carry the individual shares.
function takeLoot({ sides, result }: PlanetBattle, planet: IPlanetDocument): Loot {
  const winners = sides.inbound.filter((arrival) => {
    const { fleet, player } = arrival
    if (!attacks(arrival) || fleet.isFinished) {
      return false
    }
    const side = sides.sideByPlayerId.get(fleet.playerId) ?? player.user.username
    return side === result.winner && side !== sides.ownerSide
  })
  const freeCapacity = winners.map(({ fleet, player }) => {
    const capacity = getFleetResourceCapacity(fleet.units, player.perks)
    return Math.max(0, capacity - fleet.resources)
  })
  const shares = shareLoot(planet.resources, freeCapacity)
  const byPlayerId: Loot['byPlayerId'] = new Map()
  for (const [index, { task, fleet, fromPlanet }] of winners.entries()) {
    addTaskResult(task, { loot: shares[index] })
    fleet.resources += shares[index]
    const entries = byPlayerId.get(fleet.playerId) ?? []
    entries.push({ origin: fromPlanet.name, resources: shares[index] })
    byPlayerId.set(fleet.playerId, entries)
  }
  const total = shares.reduce((sum, n) => sum + n, 0)
  planet.resources -= total
  return { byPlayerId, total }
}

// Returns the players that founded a colony.
async function settleMissions({ sides, second, result }: PlanetBattle) {
  const claims: string[] = []
  for (const arrival of sides.inbound) {
    const colonizer = await settleArrival(arrival, second, result)
    if (colonizer) {
      claims.push(colonizer)
    }
  }
  return claims
}

async function awardPoints({ trigger, second, sides, result }: PlanetBattle) {
  for (const award of result.awards) {
    const playerId = sides.playerIdByName.get(award.player)
    if (!playerId) {
      continue
    }
    await new PointModel({
      type: 'Battle',
      second,
      points: award.points,
      playerId,
      taskId: trigger.taskId,
      sourceName: award.unit,
      sourceId: String(sides.catalog.get(award.unit)!._id)
    }).save()
  }
}

async function deliverReports(battle: PlanetBattle, loot: Loot, claims: string[]) {
  const { trigger, second, sides, archive, result } = battle
  const { planet, attackedOwner } = trigger
  const report: BattleReport = {
    planet: planet.name,
    coordinates: planet.coordinates,
    second,
    observers: sides.observers,
    claims,
    result
  }
  const recipients = new Set(sides.playerIdByName.values())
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
        loot: loot.byPlayerId.get(playerId),
        resourcesLost: playerId === attackedOwner ? loot.total : undefined
      },
      playerId,
      createdAt: second
    }).save()
  }
  return data
}
