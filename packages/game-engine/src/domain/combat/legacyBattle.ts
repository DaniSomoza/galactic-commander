// Frozen version 1 rules for reports created before grouped combat.
import { effective, Force, Role, roles, targets } from './combat'
import { Weights } from './weights'

type Wound = { health: number; shield: number }
type Round = {
  turn: number
  impacts: number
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

function prepare(forces: Force[]) {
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
  return { players, stacks }
}

export type Impact = {
  shot: number
  jump: number
  attacker: number
  shooterId: number
  victim: number
  targetId: number
  attack: number
  absorbed: number
  damage: number
  health: number
  shield: number
  survivors: number
  excess: number
  carried: number
}

export const impactsPerPage = 25
type Trace = { turn: number; offset: number; hits: Impact[] }

export default function resolveBattle(forces: Force[], seed: number) {
  const result = run(prepare(forces), seed)
  if (!result) {
    throw new Error('Battle ended without a result')
  }
  return result
}

// Replay frozen effective stats without applying today's bonuses or modifying the report.
export function replayImpacts(
  { seed, stacks, version }: Pick<BattleResult, 'seed' | 'stacks' | 'version'>,
  turn: number,
  page: number
) {
  if (version !== 1 || !Number.isSafeInteger(page) || page < 1) {
    throw new Error('Unsupported battle replay')
  }
  const hits: Impact[] = []
  run(
    { players: [], stacks: stacks.map((s) => ({ ...s, alive: s.initial, kills: 0, points: 0 })) },
    seed,
    { turn, offset: (page - 1) * impactsPerPage, hits }
  )
  return hits
}

function run({ players, stacks }: ReturnType<typeof prepare>, seed: number, trace?: Trace) {
  const initialSeed = seed
  // Only replays need stable target numbers across the swap on death.
  const identities = trace && stacks.map(() => new Map<number, number>())
  // Fixed integer generator for identical browser/server replays.
  function draw(total: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * total)
  }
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
  const awards = new Map<
    string,
    { player: string; unit: string; quantity: number; points: number }
  >()
  function eligible(i: number) {
    const s = stacks[i]
    const pool = pools.get(s.unit.role)!
    const range = ranges.get(s.side)!
    const before = pool.before(range.start)
    const friendly = pool.before(range.end) - before
    return { pool, before, friendly, total: pool.total - friendly }
  }
  let shot = 0
  function shoot(i: number, round: Round, shooterId: number) {
    const attacker = stacks[i]
    let remaining = attacker.unit.attack
    let jump = 0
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
      if (jump === 0) {
        shot++
      }
      round.impacts++
      const next = Math.floor((remaining * 80) / 100)
      const ids = identities?.[j]
      if (
        trace &&
        trace.turn === round.turn &&
        round.impacts > trace.offset &&
        trace.hits.length < impactsPerPage
      ) {
        trace.hits.push({
          shot,
          jump,
          attacker: i,
          shooterId,
          victim: j,
          targetId: (ids?.get(slot) ?? slot) + 1,
          attack: damage + absorbed + remaining,
          absorbed,
          damage,
          health: hit.health,
          shield: hit.shield,
          survivors: victim.alive - Number(hit.health === 0),
          excess: remaining,
          carried: next
        })
      }
      if (hit.health > 0) {
        state.set(slot, hit)
        break
      }
      // Swap the final living slot into the hole, retaining any wounds.
      victim.alive--
      if (ids) {
        ids.set(slot, ids.get(victim.alive) ?? victim.alive)
        ids.delete(victim.alive)
      }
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
      const key = JSON.stringify([attacker.player, victim.unit.name])
      const award = awards.get(key) ?? {
        player: attacker.player,
        unit: victim.unit.name,
        quantity: 0,
        points: 0
      }
      award.quantity++
      award.points += victim.unit.cost
      attacker.points += victim.unit.cost
      awards.set(key, award)
      jump++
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
    return {
      version: 1 as const,
      seed: initialSeed,
      players,
      stacks,
      rounds,
      winner,
      reason,
      awards: [...awards.values()]
    }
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
    shot = 0
    const round: Round = {
      turn,
      impacts: 0,
      damage: 0,
      absorbed: 0,
      recovered: 0,
      lost: 0,
      casualties: {}
    }
    rounds.push(round)
    // A unit killed earlier this turn still fires from the opening roster.
    const roster =
      trace?.turn === turn ? identities?.map((ids) => ({ ids: new Map(ids), slot: 0 })) : undefined
    while (shots.total) {
      const i = shots.pick(draw(shots.total))
      shots.remove(i, 1)
      const shooter = roster?.[i]
      const slot = shooter ? shooter.slot++ : 0
      shoot(i, round, (shooter?.ids.get(slot) ?? slot) + 1)
      if (trace && trace.hits.length === impactsPerPage) {
        break
      }
    }
    if (trace && turn === trace.turn) {
      return undefined
    }
  }
}
