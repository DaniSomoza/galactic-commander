import { CombatUnit, Force, Role } from '../domain/combat/combat'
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
