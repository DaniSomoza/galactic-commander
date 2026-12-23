import { effective, targets, type Force } from './combat'
import { applyVolley } from './groupDamage'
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
  regeneration: { group: number; shield: number; health: number }[]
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
  for (const f of forces) {
    for (const entry of f.units) {
      const amount = entry.amount
      if (amount <= 0) {
        continue
      }
      const unit = effective(entry.unit, f.bonuses)
      const key = JSON.stringify([f.side, f.player, unit])
      const stack: Stack = map.get(key) ?? {
        player: f.player,
        side: f.side,
        unit,
        initial: 0,
        alive: 0,
        kills: 0,
        points: 0,
        origins: []
      }
      if (f.surface !== undefined) {
        stack.surface = (stack.surface ?? 0) + (f.surface ? amount : 0)
        stack.orbit = (stack.orbit ?? 0) + (f.surface ? 0 : amount)
      }
      stack.initial += amount
      stack.alive += amount
      stack.origins.push({ source: f.source, initial: amount, alive: amount, landing: f.landing })
      map.set(key, stack)
    }
  }
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, s]) => s)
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
  const players = [
    ...new Map(
      forces.map((f) => [f.player, { player: f.player, side: f.side, bonuses: f.bonuses }])
    ).values()
  ]
  const stacks = groups(forces)
  const outcome = run(stacks, seed, record)
  const draw = random(seed ^ 0x9e3779b9)
  for (const s of stacks) {
    distribute(s, draw)
  }
  return { players, stacks, ...outcome }
}

function run(stacks: Stack[], seed: number, record?: RecordVolleys) {
  const draw = random(seed)
  const fronts = stacks.map(({ unit }) => ({ health: unit.health, shield: unit.shield }))
  const rounds: Round[] = []
  const awards = new Map<string, BattleResult['awards'][number]>()
  function eligible(a: Stack, b: Stack) {
    return b.alive > 0 && a.side !== b.side && targets[a.unit.role].includes(b.unit.role)
  }
  function credit(a: Stack, v: Stack, kills: number) {
    const key = JSON.stringify([a.player, v.unit.name])
    const award = awards.get(key) ?? { player: a.player, unit: v.unit.name, quantity: 0, points: 0 }
    const value = kills * v.unit.cost
    award.quantity += kills
    award.points += value
    awards.set(key, award)
    a.points += value
    a.kills += kills
  }

  function fire(i: number, firing: number, shot: number, round: Round) {
    const a = stacks[i]
    const pool = stacks.flatMap((v, j) => (eligible(a, v) ? [j] : []))
    if (!pool.length) {
      return
    }
    const weight = (j: number) => Math.max(1, stacks[j].unit.cost) * stacks[j].alive
    let total = pool.reduce((n, j) => n + weight(j), 0)
    function pick() {
      let roll = draw(total)
      for (const j of pool) {
        roll -= weight(j)
        if (roll < 0) {
          return j
        }
      }
      throw new Error('Invalid target weights')
    }
    // Draw at most 100 packets of whole weapons. Merge all packets for one target.
    const packets = pool.length === 1 ? 1 : Math.min(firing, 100)
    const assignments = new Map<number, number>()
    for (let k = 0; k < packets; k++) {
      const j = pick()
      const count = Math.floor(firing / packets) + Number(k < firing % packets)
      assignments.set(j, (assignments.get(j) ?? 0) + count)
    }
    let overflow = 0
    function hit(j: number, attack: number, assigned: number, jump: number, transferredFrom = 0) {
      const v = stacks[j]
      const before = v.alive
      const { absorbed, damage, kills, excess } = applyVolley(
        v.unit,
        fronts[j],
        before,
        attack,
        a.unit.piercing
      )
      round.absorbed += absorbed
      round.damage += damage
      if (kills) {
        total -= kills * Math.max(1, v.unit.cost)
        v.alive -= kills
        round.casualties[j] = (round.casualties[j] ?? 0) + kills
        credit(a, v, kills)
      }
      overflow += excess
      round.impacts++
      round.volleys.push({
        shot,
        jump,
        attacker: i,
        victim: j,
        firing,
        assigned,
        before,
        attack,
        absorbed,
        damage,
        ...fronts[j],
        survivors: v.alive,
        kills,
        excess,
        transferredFrom
      })
    }
    // Resolve every original allocation before retargeting any unused damage.
    for (const [j, count] of assignments) {
      hit(j, count * a.unit.attack, count, 0)
    }
    let jump = 0
    while (overflow > 0 && total > 0) {
      const excess = overflow
      const power = Math.floor(excess * 0.8)
      round.lost += excess - power
      if (!power) {
        break
      }
      overflow = 0
      hit(pick(), power, 0, ++jump, excess)
    }
  }

  function result(winner: string | null, reason: BattleResult['reason']) {
    return { winner, reason, rounds, awards: [...awards.values()] }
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
    const able = stacks.map((a) =>
      a.alive && a.unit.attack && stacks.some((b) => eligible(a, b)) ? a.alive : 0
    )
    if (!able.some(Boolean)) {
      return result(null, 'stalemate')
    }
    if (turn > 1) {
      stacks.forEach(({ unit, alive }, i) => {
        if (!alive) {
          return
        }
        const front = fronts[i]
        const shield = Math.min(unit.shield - front.shield, unit.shieldRecovery)
        const health = Math.min(unit.health - front.health, unit.recovery)
        front.shield += shield
        front.health += health
        if (shield || health) {
          const previous = rounds[rounds.length - 1]
          previous.recovered += shield + health
          previous.regeneration.push({ group: i, shield, health })
        }
      })
    }
    const roster = able.flatMap((amount, i) => {
      const { unit, origins } = stacks[i]
      if (turn === 0 && unit.role !== 'orbital') {
        return []
      }
      if (amount && turn === 1 && unit.role === 'troop') {
        amount = origins.reduce((n, o) => n + (o.landing ? 0 : o.initial), 0)
      }
      return amount ? [{ i, amount }] : []
    })
    if (turn === 0 && !roster.length) {
      continue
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
      const k = draw(roster.length)
      const { i, amount } = roster[k]
      roster[k] = roster[roster.length - 1]
      roster.pop()
      fire(i, amount, ++shot, round)
    }
    // Live battles release each turn after archiving. Simulations retain the full log.
    if (record && round.volleys.length) {
      record(turn, round.volleys)
      round.volleys = []
    }
  }
}
