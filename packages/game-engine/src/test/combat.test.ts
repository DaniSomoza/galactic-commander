import pirateUnits from '../assets/units/pirates/pirateUnits'
import { combatUnit, CombatUnit, Force, Role } from '../domain/combat/combat'
import resolveBattle, { replayImpacts } from '../domain/combat/resolveBattle'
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
  expect(resolveBattle([attack, army('b', 'ground')], 1).reason).toBe('mutual')
})
test('excess loses 20 percent on each transfer', () => {
  const battle = resolveBattle(
    [
      army('a', 'ship', { attack: 700 }),
      army('b', 'fighter', { health: 260, shield: 15, attack: 0 }, 3)
    ],
    3
  )
  expect(battle.rounds[0]).toMatchObject({ damage: 557, absorbed: 45, lost: 98 })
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

test('replays the exact chained impacts and shield absorption from the saved report', () => {
  const battle = resolveBattle(
    [
      army('a', 'ship', { attack: 700 }),
      army('b', 'fighter', { health: 260, shield: 15, attack: 0 }, 3)
    ],
    3
  )
  const saved = JSON.stringify(battle)
  const impacts = replayImpacts(battle, 1, 1)
  expect(new Set(impacts.map((hit) => hit.targetId)).size).toBe(3)
  expect(impacts.map((hit) => hit.shooterId)).toEqual([1, 1, 1])
  expect(impacts).toMatchObject([
    {
      shot: 1,
      jump: 0,
      attack: 700,
      absorbed: 15,
      damage: 260,
      health: 0,
      excess: 425,
      carried: 340,
      survivors: 2
    },
    {
      shot: 1,
      jump: 1,
      attack: 340,
      absorbed: 15,
      damage: 260,
      health: 0,
      excess: 65,
      carried: 52,
      survivors: 1
    },
    { shot: 1, jump: 2, attack: 52, absorbed: 15, damage: 37, health: 223, survivors: 1 }
  ])
  expect(JSON.stringify(battle)).toBe(saved)
})

test('replays later rounds in pages using effective stats and stable target IDs', () => {
  const a = army('a', 'ship', { attack: 1, piercing: true }, 30)
  a.bonuses = [{ FLEET_ATTACK_BONUS: 100 }]
  const battle = resolveBattle([a, army('b', 'ship', { health: 100, attack: 0, shield: 25 })], 0)
  const hits = [...replayImpacts(battle, 2, 1), ...replayImpacts(battle, 2, 2)]
  expect(hits).toHaveLength(20)
  expect(hits[0]).toMatchObject({ attack: 2, absorbed: 0, shield: 25, health: 38 })
  expect(replayImpacts(battle, 1, 2)).toHaveLength(5)
  expect(hits[19]).toMatchObject({ targetId: 1, health: 0 })
})
