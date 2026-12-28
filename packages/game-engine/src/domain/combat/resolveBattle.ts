import { effective, targets, type Force } from './combat'
import captureShips from './captureShips'
import { applyVolley } from './groupDamage'
import regenerateGroup from './regenerateGroup'
import type { IPlanetCoordinates } from '../types/IPlanet'

type Origin = { source: string; initial: number; alive: number; landing: boolean }
type PublicStack = {
  surface?: number
  orbit?: number
  player: string
  side: string
  unit: ReturnType<typeof effective>
  initial: number
  alive: number
  kills: number
  points: number
}
type Stack = PublicStack & { origins: Origin[] }
export type Round = {
  volleys: Volley[]
  // revived: destroyed organic ships that came back
  regeneration: { group: number; shield: number; health: number; revived?: number }[]
  turn: number
  impacts: number
  damage: number
  absorbed: number
  recovered: number
  lost: number
  casualties: Record<number, number>
}
export type PublicBattleResult = {
  players: Pick<Force, 'player' | 'side' | 'bonuses'>[]
  stacks: PublicStack[]
  rounds: Round[]
  awards: { player: string; unit: string; quantity: number; points: number }[]
  // ships that change sides: the name is the one of the destroyed ship
  captures: { player: string; unit: string; amount: number }[]
  winner: string | null
  reason: 'victory' | 'mutual' | 'limit' | 'stalemate'
}
export type BattleResult = Omit<PublicBattleResult, 'stacks'> & { stacks: Stack[] }
export type PublicBattleReport = {
  coordinates?: IPlanetCoordinates
  second?: number
  planet: string
  observers: { player: string; probe: string }[]
  claims: string[]
  result: PublicBattleResult
}
export type BattleReport = Omit<PublicBattleReport, 'result'> & { result: BattleResult }
export type Volley = {
  shot: number
  jump: number
  attacker: number
  victim: number
  firing: number
  assigned: number
  before: number
  attack: number
  absorbed: number
  damage: number
  health: number
  shield: number
  survivors: number
  kills: number
  excess: number
  transferredFrom: number
}
export type BattleReference = {
  reportId: string
  planet: string
  resourcesLost?: number
  loot?: { origin: string; resources: number }[]
}
type RecordVolleys = (turn: number, volleys: Volley[]) => void

function random(seed: number) {
  return (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * limit)
  }
}

function groups(forces: Force[]) {
  const map = new Map<string, Stack>()
  for (const force of forces) {
    for (const entry of force.units) {
      const amount = entry.amount
      if (amount <= 0) {
        continue
      }
      const unit = effective(entry.unit, force.bonuses)
      const key = JSON.stringify([force.side, force.player, unit])
      const stack: Stack = map.get(key) ?? {
        player: force.player,
        side: force.side,
        unit,
        initial: 0,
        alive: 0,
        kills: 0,
        points: 0,
        origins: []
      }
      if (force.surface !== undefined) {
        stack.surface = (stack.surface ?? 0) + (force.surface ? amount : 0)
        stack.orbit = (stack.orbit ?? 0) + (force.surface ? 0 : amount)
      }
      stack.initial += amount
      stack.alive += amount
      stack.origins.push({
        source: force.source,
        initial: amount,
        alive: amount,
        landing: force.landing
      })
      map.set(key, stack)
    }
  }
  // Use the same stack order for every replay, regardless of the order forces arrived in.
  const sortedKeys = [...map.keys()].sort()
  return sortedKeys.map((key) => map.get(key)!)
}

// A separate random stream keeps the battle identical when a fleet is split.
// Systematic rounding preserves the exact total and never exceeds a source's manifest.
function distribute(stack: Stack, draw: ReturnType<typeof random>) {
  let cumulative = 0
  let assigned = 0
  const offset = draw(stack.initial)
  for (const origin of stack.origins) {
    cumulative += origin.initial
    const total = Number(
      (BigInt(cumulative) * BigInt(stack.alive) + BigInt(offset)) / BigInt(stack.initial)
    )
    origin.alive = total - assigned
    assigned = total
  }
}

export default function resolveBattle(forces: Force[], seed: number, record?: RecordVolleys) {
  const participants = new Map<string, PublicBattleResult['players'][number]>()
  for (const { player, side, bonuses } of forces) {
    participants.set(player, { player, side, bonuses })
  }
  const players = [...participants.values()]
  const stacks = groups(forces)
  const outcome = run(stacks, seed, record)
  const draw = random(seed ^ 0x9e3779b9)
  for (const stack of stacks) {
    distribute(stack, draw)
  }
  const captures = captureShips({ players, stacks, ...outcome })
  return { players, stacks, ...outcome, captures }
}

function canTarget(attacker: Stack, target: Stack) {
  return (
    target.alive > 0 &&
    attacker.side !== target.side &&
    targets[attacker.unit.role].includes(target.unit.role)
  )
}

function targetWeight(target: Stack, amount = target.alive) {
  return Math.max(1, target.unit.cost) * amount
}

function firingStrength(stack: Stack, turn: number) {
  if (turn === 0 && stack.unit.role !== 'orbital') {
    return 0
  }
  if (turn === 1 && stack.unit.role === 'troop' && !stack.unit.airborne) {
    // Orbital fire cannot hit troops. Before landing ends, only the surface controller and the
    // airborne troops fire.
    let ready = 0
    for (const origin of stack.origins) {
      if (!origin.landing) {
        ready += origin.initial
      }
    }
    return ready
  }
  return stack.alive
}

// Freeze firing strength before casualties. A stack killed this round still gets its shot.
function prepareRound(stacks: Stack[], turn: number) {
  const roster: { stackIndex: number; amount: number }[] = []
  let canEverFire = false
  for (const [stackIndex, attacker] of stacks.entries()) {
    if (!attacker.alive || !attacker.unit.attack) {
      continue
    }
    if (!stacks.some((target) => canTarget(attacker, target))) {
      continue
    }
    // A temporary wait (e.g. all troops landing) is not a stalemate.
    canEverFire = true
    const amount = firingStrength(attacker, turn)
    if (amount > 0) {
      roster.push({ stackIndex, amount })
    }
  }
  return { roster, canEverFire }
}

function assignWeapons(firing: number, targetCount: number, pickTarget: () => number) {
  // Draw at most 100 packets of whole weapons. Merge all packets for one target.
  const packetCount = targetCount === 1 ? 1 : Math.min(firing, 100)
  const weaponsPerPacket = Math.floor(firing / packetCount)
  const extraWeapons = firing % packetCount
  const assignments = new Map<number, number>()
  for (let packet = 0; packet < packetCount; packet++) {
    const targetIndex = pickTarget()
    let weapons = weaponsPerPacket
    if (packet < extraWeapons) {
      weapons++
    }
    const alreadyAssigned = assignments.get(targetIndex) ?? 0
    assignments.set(targetIndex, alreadyAssigned + weapons)
  }
  return assignments
}

function run(stacks: Stack[], seed: number, record?: RecordVolleys) {
  const draw = random(seed)
  // Each stack has one partially damaged unit at the front. The rest are intact.
  const fronts = stacks.map(({ unit }) => ({ health: unit.health, shield: unit.shield }))
  const rounds: Round[] = []
  const awards = new Map<string, BattleResult['awards'][number]>()
  // Who destroyed the ships of each organic group, in order.
  const fallen = new Map<number, { attacker: Stack; kills: number }[]>()
  function credit(attacker: Stack, target: Stack, kills: number) {
    const key = JSON.stringify([attacker.player, target.unit.name])
    const award = awards.get(key) ?? {
      player: attacker.player,
      unit: target.unit.name,
      quantity: 0,
      points: 0
    }
    const value = kills * target.unit.cost
    award.quantity += kills
    award.points += value
    awards.set(key, award)
    attacker.points += value
    attacker.kills += kills
  }

  // The last ships to fall come back first. They give no points, unless they fall again.
  function revive(targetIndex: number, amount: number) {
    const target = stacks[targetIndex]
    const kills = fallen.get(targetIndex) ?? []
    target.alive += amount
    while (amount > 0) {
      const last = kills[kills.length - 1]
      const undone = Math.min(amount, last.kills)
      credit(last.attacker, target, -undone)
      last.kills -= undone
      amount -= undone
      if (!last.kills) {
        kills.pop()
      }
    }
  }

  function fire(attackerIndex: number, firing: number, shot: number, round: Round) {
    const attacker = stacks[attackerIndex]
    // Earlier shots may have destroyed targets since the round started.
    const targetPool: number[] = []
    let remainingWeight = 0
    for (const [targetIndex, target] of stacks.entries()) {
      if (canTarget(attacker, target)) {
        targetPool.push(targetIndex)
        remainingWeight += targetWeight(target)
      }
    }
    if (!targetPool.length) {
      return
    }

    function pickTarget() {
      let roll = draw(remainingWeight)
      for (const targetIndex of targetPool) {
        roll -= targetWeight(stacks[targetIndex])
        if (roll < 0) {
          return targetIndex
        }
      }
      throw new Error('Invalid target weights')
    }
    const assignments = assignWeapons(firing, targetPool.length, pickTarget)

    function hit(
      targetIndex: number,
      attack: number,
      assigned: number,
      jump: number,
      transferredFrom = 0
    ) {
      const target = stacks[targetIndex]
      const before = target.alive
      const { absorbed, damage, kills, excess } = applyVolley(
        target.unit,
        fronts[targetIndex],
        before,
        attack,
        attacker.unit.piercing
      )
      round.absorbed += absorbed
      round.damage += damage
      if (kills) {
        remainingWeight -= targetWeight(target, kills)
        target.alive -= kills
        round.casualties[targetIndex] = (round.casualties[targetIndex] ?? 0) + kills
        credit(attacker, target, kills)
        if (target.unit.regeneration) {
          const previous = fallen.get(targetIndex) ?? []
          previous.push({ attacker, kills })
          fallen.set(targetIndex, previous)
        }
      }
      round.impacts++
      round.volleys.push({
        shot,
        jump,
        attacker: attackerIndex,
        victim: targetIndex,
        firing,
        assigned,
        before,
        attack,
        absorbed,
        damage,
        ...fronts[targetIndex],
        survivors: target.alive,
        kills,
        excess,
        transferredFrom
      })
      return excess
    }
    // Resolve every original allocation before retargeting any unused damage.
    let overflow = 0
    for (const [targetIndex, count] of assignments) {
      overflow += hit(targetIndex, count * attacker.unit.attack, count, 0)
    }
    let jump = 0
    while (overflow > 0 && remainingWeight > 0) {
      const excess = overflow
      const power = Math.floor(excess * 0.8)
      round.lost += excess - power
      if (!power) {
        break
      }
      jump++
      overflow = hit(pickTarget(), power, 0, jump, excess)
    }
  }

  function result(winner: string | null, reason: BattleResult['reason']) {
    return {
      winner,
      reason,
      rounds,
      awards: [...awards.values()].filter(({ quantity }) => quantity > 0)
    }
  }
  for (let turn = 0; ; turn++) {
    const sides = new Set(stacks.filter((s) => s.alive).map((s) => s.side))
    if (!sides.size) {
      return result(null, 'mutual')
    }
    if (sides.size === 1) {
      return result([...sides][0], 'victory')
    }
    if (turn > 100) {
      return result(null, 'limit')
    }
    const { roster, canEverFire } = prepareRound(stacks, turn)
    if (!canEverFire) {
      return result(null, 'stalemate')
    }
    if (turn === 0 && !roster.length) {
      continue
    }
    if (turn > 1) {
      stacks.forEach(({ unit, alive, initial }, i) => {
        if (!alive) {
          return
        }
        const front = fronts[i]
        const shield = Math.min(unit.shield - front.shield, unit.shieldRecovery)
        const wounds = Math.min(unit.health - front.health, unit.recovery)
        front.shield += shield
        front.health += wounds
        const body = regenerateGroup(unit, front, alive, initial)
        const health = wounds + body.health
        if (body.revived) {
          revive(i, body.revived)
        }
        if (shield || health) {
          const previous = rounds[rounds.length - 1]
          previous.recovered += shield + health
          previous.regeneration.push({ group: i, shield, health, revived: body.revived })
        }
      })
      // The ships that came back fire too.
      for (const entry of roster) {
        entry.amount = firingStrength(stacks[entry.stackIndex], turn)
      }
    }
    const round: Round = {
      turn,
      impacts: 0,
      volleys: [],
      regeneration: [],
      damage: 0,
      absorbed: 0,
      recovered: 0,
      lost: 0,
      casualties: {}
    }
    rounds.push(round)
    let shot = 0
    while (roster.length) {
      // Draw without replacement. Fill the gap with the last unused attacker.
      const position = draw(roster.length)
      const { stackIndex, amount } = roster[position]
      roster[position] = roster[roster.length - 1]
      roster.pop()
      shot++
      fire(stackIndex, amount, shot, round)
    }
    // Live battles release each turn after archiving. Simulations retain the full log.
    if (record && round.volleys.length) {
      record(turn, round.volleys)
      round.volleys = []
    }
  }
}
