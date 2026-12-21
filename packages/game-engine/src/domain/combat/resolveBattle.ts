import { effective, Force, Role, roles, targets } from './combat'
import { Weights } from './weights'

type Wound = { health: number; shield: number }
type Round = {
  turn: number
  damage: number
  absorbed: number
  recovered: number
  lost: number
  casualties: Record<number, number>
}
export type BattleResult = ReturnType<typeof resolveBattle>
export type BattleReport = {
  planet: string
  observers: { player: string; probe: string }[]
  claims: string[]
  result: BattleResult
}

export default function resolveBattle(forces: Force[], seed: number) {
  // Fixed integer generator for identical browser/server replays.
  function draw(total: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * total)
  }
  const players = [
    ...new Map(
      forces.map((f) => [f.player, { player: f.player, side: f.side, bonuses: f.bonuses }])
    ).values()
  ]
  const stacks = forces
    .flatMap((f) =>
      f.units
        .filter((u) => u.amount > 0)
        .map(({ unit, amount }) => ({
          player: f.player,
          side: f.side,
          source: f.source,
          unit: effective(unit, f.bonuses),
          landing: f.landing,
          initial: amount,
          alive: amount,
          points: 0,
          kills: 0
        }))
    )
    .sort((a, b) => (a.side < b.side ? -1 : a.side > b.side ? 1 : 0))
  const wounds = stacks.map(() => new Map<number, Wound>())
  const ranges = new Map<string, { start: number; end: number }>()
  stacks.forEach(({ side }, i) => {
    ranges.set(side, { start: ranges.get(side)?.start ?? i, end: i + 1 })
  })
  const pools = new Map<Role, Weights>()
  for (const role of roles) {
    pools.set(
      role,
      new Weights(
        stacks.map((s) =>
          targets[role].includes(s.unit.role) ? Math.max(1, s.unit.cost) * s.alive : 0
        )
      )
    )
  }
  const rounds: Round[] = []
  const awards = new Map<string, { player: string; unit: string; points: number }>()
  function eligible(i: number) {
    const s = stacks[i]
    const pool = pools.get(s.unit.role)!
    const range = ranges.get(s.side)!
    const before = pool.before(range.start)
    const friendly = pool.before(range.end) - before
    return { pool, before, friendly, total: pool.total - friendly }
  }
  function shoot(i: number, round: Round) {
    const attacker = stacks[i]
    let remaining = attacker.unit.attack
    while (remaining > 0) {
      const { pool, before, friendly, total } = eligible(i)
      if (!total) {
        break
      }
      const n = draw(total)
      const j = pool.pick(n < before ? n : n + friendly)
      const victim = stacks[j]
      const slot = draw(victim.alive)
      const state = wounds[j]
      const hit = state.get(slot) ?? { health: victim.unit.health, shield: victim.unit.shield }
      const absorbed = attacker.unit.piercing ? 0 : Math.min(hit.shield, remaining)
      hit.shield -= absorbed
      remaining -= absorbed
      round.absorbed += absorbed
      const damage = Math.min(remaining, hit.health)
      hit.health -= damage
      round.damage += damage
      remaining -= damage
      if (hit.health > 0) {
        state.set(slot, hit)
        break
      }
      // Swap the final living slot into the hole, retaining any wounds.
      victim.alive--
      const last = state.get(victim.alive)
      state.delete(slot)
      if (slot !== victim.alive && last) {
        state.set(slot, last)
      }
      state.delete(victim.alive)
      for (const [role, weights] of pools) {
        if (targets[role].includes(victim.unit.role)) {
          weights.remove(j, Math.max(1, victim.unit.cost))
        }
      }
      round.casualties[j] = (round.casualties[j] ?? 0) + 1
      attacker.kills++
      if (['ship', 'fighter', 'cruiser'].includes(victim.unit.role)) {
        const key = JSON.stringify([attacker.player, victim.unit.name])
        const award = awards.get(key) ?? {
          player: attacker.player,
          unit: victim.unit.name,
          points: 0
        }
        award.points += victim.unit.cost
        attacker.points += victim.unit.cost
        awards.set(key, award)
      }
      const next = Math.floor((remaining * 80) / 100)
      round.lost += remaining - next
      remaining = next
    }
  }
  function restore(round: Round) {
    wounds.forEach((state, i) => {
      const unit = stacks[i].unit
      if (!unit.recovery && !unit.shieldRecovery) {
        return
      }
      for (const [slot, hit] of state) {
        const shield = Math.min(unit.shield - hit.shield, unit.shieldRecovery)
        const health = Math.min(unit.health - hit.health, unit.recovery)
        hit.shield += shield
        hit.health += health
        round.recovered += health + shield
        if (hit.shield === unit.shield && hit.health === unit.health) {
          state.delete(slot)
        }
      }
    })
  }
  function result(winner: string | null, reason: 'victory' | 'mutual' | 'stalemate' | 'limit') {
    return { players, stacks, rounds, winner, reason, awards: [...awards.values()] }
  }
  for (let turn = 0; ; turn++) {
    const sides = new Set(stacks.filter((s) => s.alive).map((s) => s.side))
    if (sides.size === 0) {
      return result(null, 'mutual')
    }
    if (sides.size === 1) {
      return result([...sides][0], 'victory')
    }
    if (turn > 100) {
      return result(null, 'limit')
    }
    const able = stacks.map((s, i) => (s.alive && s.unit.attack && eligible(i).total ? s.alive : 0))
    if (!able.some(Boolean)) {
      return result(null, 'stalemate')
    }
    if (turn > 1) {
      restore(rounds[rounds.length - 1])
    }
    const shots = new Weights(
      able.map((count, i) => {
        const { unit, landing } = stacks[i]
        if (turn === 0 && unit.role !== 'orbital') {
          return 0
        }
        if (turn === 1 && unit.role === 'troop' && landing && !unit.airborne) {
          return 0
        }
        return count
      })
    )
    if (turn === 0 && !shots.total) {
      continue
    }
    const round: Round = { turn, damage: 0, absorbed: 0, recovered: 0, lost: 0, casualties: {} }
    rounds.push(round)
    while (shots.total) {
      const i = shots.pick(draw(shots.total))
      shots.remove(i, 1)
      shoot(i, round)
    }
  }
}
