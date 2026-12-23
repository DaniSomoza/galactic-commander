import pirateUnits from '../assets/units/pirates/pirateUnits'
import { combatUnit, CombatUnit, Force, Role } from '../domain/combat/combat'
import resolveBattle from '../domain/combat/resolveBattle'
function army(player: string, role: Role, values: Partial<CombatUnit> = {}, amount = 1): Force {
  return {
    player,
    side: player,
    source: player,
    landing: false,
    bonuses: [],
    units: [
      {
        amount,
        unit: {
          role,
          name: role,
          attack: 10,
          health: 10,
          shield: 0,
          airborne: false,
          organic: false,
          piercing: false,
          invisible: false,
          cost: 50,
          ...values
        }
      }
    ]
  }
}
test('mutual kills score even for destroyed attackers and replay exactly', () => {
  const inputs = [army('a', 'ship'), army('b', 'ship')]
  const battle = resolveBattle(inputs, 42)
  expect(battle.reason).toBe('mutual')
  expect(battle.stacks.map((s) => s.points)).toEqual([50, 50])
  expect(resolveBattle(inputs, 42)).toEqual(battle)
})
test('orbital kill prevents round one and ordinary landing cannot fire until round two', () => {
  const battle = resolveBattle([army('a', 'orbital'), army('b', 'ship')], 1)
  expect(battle.winner).toBe('a')
  expect(battle.rounds.map((r) => r.turn)).toEqual([0])
  const attack = { ...army('a', 'troop'), landing: true }
  expect(resolveBattle([attack, army('b', 'ground')], 1).winner).toBe('b')
  expect(resolveBattle([attack, army('b', 'orbital')], 1).rounds.map((r) => r.turn)).toEqual([1, 2])
  attack.units[0].unit.airborne = true
  expect(resolveBattle([attack, army('b', 'ground')], 1).winner).toBe('b')
})
test('multiple kills in the same group do not incur a transfer penalty', () => {
  const battle = resolveBattle(
    [
      army('a', 'ship', { attack: 700 }),
      army('b', 'fighter', { health: 260, shield: 15, attack: 0 }, 3)
    ],
    3
  )
  expect(battle.rounds[0]).toMatchObject({ damage: 655, absorbed: 45, lost: 0 })
})
test('shield bypass, organic healing and 100 round cap', () => {
  const organic = army('a', 'ship', { organic: true, health: 100, attack: 1, shield: 50 })
  organic.bonuses = [{ FLEET_HULL_REGENERATION_BONUS: 20 }]
  const target = army('b', 'ship', { shield: 100, attack: 10 })
  expect(resolveBattle([organic, target], 2).rounds[0].recovered).toBe(10)
  target.bonuses = [{ FLEET_SHIELD_REGENERATION_BONUS: 5 }]
  const draw = resolveBattle([organic, target], 2)
  expect(draw.reason).toBe('limit')
  expect(draw.rounds).toHaveLength(100)
  organic.units[0].unit.piercing = true
  expect(resolveBattle([organic, target], 2).winner).toBe('a')
})
test('friendly forces cannot be hit and inaccessible enemies draw', () => {
  const a = army('a', 'ship')
  const ally = { ...army('c', 'ship'), side: 'a' }
  expect(resolveBattle([a, ally, army('b', 'troop')], 3).reason).toBe('stalemate')
  const won = resolveBattle([a, ally, army('b', 'cruiser')], 3)
  expect(won.winner).toBe('a')
  expect(won.awards.filter((award) => award.player !== 'b')).toHaveLength(1)
})
test('large multi-side battles conserve units and kill credit', () => {
  const result = resolveBattle(
    ['a', 'b', 'c'].map((p) => army(p, 'fighter', {}, 10000)),
    66
  )
  const killed = result.stacks.reduce((n, s) => n + s.initial - s.alive, 0)
  expect(result.awards.reduce((n, s) => n + s.points, 0)).toBe(killed * 50)
})

test('the last side standing wins on round 100', () => {
  const result = resolveBattle(
    [army('a', 'ship', { attack: 1 }), army('b', 'ship', { health: 100, attack: 0 })],
    7
  )
  expect(result.rounds).toHaveLength(100)
  expect(result.winner).toBe('a')
})

test('the losing defender scores both troop kills even when wiped out', () => {
  const battle = resolveBattle(
    [army('defender', 'troop', { attack: 23 }), army('attacker', 'troop', { cost: 25 }, 3)],
    42
  )
  expect(battle.winner).toBe('attacker')
  expect(battle.stacks.find((s) => s.player === 'defender')).toMatchObject({
    alive: 0,
    kills: 2,
    points: 50
  })
  expect(battle.awards).toContainEqual({
    player: 'defender',
    unit: 'troop',
    quantity: 2,
    points: 50
  })
})

test.each(['ground', 'orbital'] as const)(
  'destroying a %s defense scores its full cost',
  (role) => {
    const battle = resolveBattle([army('a', 'troop'), army('b', role, { cost: 300 })], 1)
    expect(battle.awards).toContainEqual({ player: 'a', unit: role, quantity: 1, points: 300 })
  }
)

test.each(pirateUnits.filter((u) => u.isHero))(
  'destroying hero $name awards its resource cost',
  (hero) => {
    const victim = combatUnit(hero)
    const battle = resolveBattle(
      [
        army('a', 'cruiser', { attack: victim.health + victim.shield }),
        army('b', victim.role, victim)
      ],
      1
    )
    expect(battle.awards).toContainEqual({
      player: 'a',
      unit: hero.name,
      quantity: 1,
      points: hero.resourceCost
    })
  }
)

test('one million weapons have bounded work and simultaneous casualties', () => {
  const battle = resolveBattle(
    [army('a', 'fighter', {}, 500000), army('b', 'fighter', {}, 500000)],
    5
  )
  expect(battle.reason).toBe('mutual')
  expect(battle.rounds).toMatchObject([{ impacts: 2, damage: 10000000 }])
  expect(battle.stacks.map((s) => s.points)).toEqual([25000000, 25000000])
})

test('splitting a fleet never changes its targeting, fire or total losses', () => {
  const enemies = [army('b', 'fighter', { attack: 4 }, 70), army('c', 'ship', { attack: 2 }, 80)]
  for (let seed = 1; seed <= 30; seed++) {
    const whole = resolveBattle([army('a', 'fighter', {}, 100), ...enemies], seed)
    const split = resolveBattle(
      [
        army('a', 'fighter', {}, 13),
        ...enemies,
        { ...army('a', 'fighter', {}, 87), source: 'second' }
      ],
      seed
    )
    expect(split.rounds).toEqual(whole.rounds)
    expect(split.awards).toEqual(whole.awards)
    const group = split.stacks[0]
    expect(group.origins.reduce((sum, o) => sum + o.alive, 0)).toBe(whole.stacks[0].alive)
    expect(group.origins.every((o) => o.alive >= 0 && o.alive <= o.initial)).toBe(true)
  }
})

test('mixed landing and stationed infantry commit only defenders in round one', () => {
  const result = resolveBattle(
    [
      army('a', 'troop', {}, 2),
      { ...army('a', 'troop', {}, 8), source: 'reinforcement', landing: true },
      army('b', 'troop', { health: 100, attack: 0 })
    ],
    7
  )
  expect(result.rounds.find((r) => r.turn === 1)!.volleys).toMatchObject([
    { firing: 2, attack: 20 }
  ])
  expect(result.rounds.find((r) => r.turn === 2)!.volleys).toMatchObject([
    { firing: 10, attack: 100 }
  ])
})

test('overflow jumps only to eligible enemies with a 20 percent penalty', () => {
  const battle = resolveBattle(
    [
      army('a', 'ship', { attack: 110 }),
      army('b', 'ship', { attack: 0 }),
      army('c', 'fighter', { attack: 0 }),
      army('d', 'troop', { attack: 0 })
    ],
    3
  )
  expect(battle.rounds.find((r) => r.turn === 1)!.volleys).toMatchObject([
    { jump: 0, attack: 110, excess: 100, kills: 1 },
    { jump: 1, transferredFrom: 100, attack: 80, kills: 1 }
  ])
  expect(battle.stacks[3].alive).toBe(1)
})

test('all allocations conserve fire and piercing ignores each shield', () => {
  const battle = resolveBattle(
    [
      army('a', 'ship', { attack: 5, piercing: true }, 101),
      army('b', 'ship', { health: 100, shield: 300, attack: 0 }, 20),
      army('c', 'ship', { health: 100, shield: 300, attack: 0 }, 20)
    ],
    4
  )
  const hits = battle.rounds.find((r) => r.turn === 1)!.volleys
  expect(hits).toHaveLength(2)
  expect(hits.reduce((n, h) => n + h.attack, 0)).toBe(505)
  expect(hits.every((h) => h.absorbed === 0 && h.shield === 300)).toBe(true)
  expect(battle.rounds[0].damage).toBe(505)
})

test('grouped volley log conserves fire, credits and casualties on every side', () => {
  const armies = Array.from({ length: 9 }, (_, i) =>
    army(
      String(i),
      'fighter',
      { attack: 13 + i, health: 25, shield: 7, cost: 10 + i, piercing: i % 2 === 0 },
      103 + i
    )
  )
  for (let seed = 0; seed < 10; seed++) {
    const result = resolveBattle(armies, seed)
    expect(result.rounds[0].impacts).toBeGreaterThan(25)
    let score = 0
    for (const round of result.rounds) {
      const impacts = round.volleys
      expect(impacts).toHaveLength(round.impacts)
      expect(impacts.reduce((sum, h) => sum + h.damage, 0)).toBe(round.damage)
      expect(impacts.reduce((sum, h) => sum + h.absorbed, 0)).toBe(round.absorbed)
      const committed = new Map<number, number>()
      for (const h of impacts) {
        expect(h.attack).toBe(h.absorbed + h.damage + h.excess)
        expect(h.before - h.kills).toBe(h.survivors)
        expect(h.attacker).not.toBe(h.victim)
        if (h.jump === 0) {
          committed.set(h.shot, (committed.get(h.shot) ?? h.firing) - h.assigned)
        } else {
          expect(h.attack).toBe(Math.floor(h.transferredFrom * 0.8))
        }
        score += h.kills * result.stacks[h.victim].unit.cost
      }
      expect([...committed.values()].every((n) => n === 0)).toBe(true)
    }
    expect(score).toBe(result.awards.reduce((n, a) => n + a.points, 0))
    expect(score).toBe(result.stacks.reduce((n, s) => n + (s.initial - s.alive) * s.unit.cost, 0))
  }
})

test('destroying a carrier in round one leaves landing infantry able to fire in round two', () => {
  const force = { ...army('a', 'ship', { attack: 0 }), landing: true }
  force.units.push(...army('a', 'troop', { health: 100 }).units)
  const result = resolveBattle([force, army('b', 'cruiser')], 1)
  expect(result.rounds[0].volleys).toMatchObject([{ kills: 1 }])
  expect(
    result.rounds[1].volleys.some((v) => result.stacks[v.attacker].unit.role === 'troop')
  ).toBe(true)
})
