import pirateUnits from '../assets/units/pirates/pirateUnits'
import cleanBattleReportFields from '../domain/combat/cleanBattleReportFields'
import { combatUnit, CombatUnit, Force, Role } from '../domain/combat/combat'
import regenerateGroup from '../domain/combat/regenerateGroup'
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
          capturable: false,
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
test('orbital kill prevents round one and troops landing cannot fire until round two', () => {
  const battle = resolveBattle([army('a', 'orbital'), army('b', 'ship')], 1)
  expect(battle.winner).toBe('a')
  expect(battle.rounds.map((r) => r.turn)).toEqual([0])
  const attack = { ...army('a', 'troop'), landing: true }
  expect(resolveBattle([attack, army('b', 'ground')], 1).winner).toBe('b')
  expect(resolveBattle([attack, army('b', 'orbital')], 1).rounds.map((r) => r.turn)).toEqual([1, 2])
})
test('airborne troops fire in round one when they land, but not in the opening volley', () => {
  const landing = (values: Partial<CombatUnit> = {}, amount = 1) => ({
    ...army('a', 'troop', { airborne: true, ...values }, amount),
    landing: true
  })
  expect(resolveBattle([landing(), army('b', 'ground')], 1).reason).toBe('mutual')
  expect(
    resolveBattle([landing(), army('b', 'orbital')], 1).rounds.map(({ turn }) => turn)
  ).toEqual([1])

  // in the same fleet, the other troops still wait for round 2
  const mixed = landing({ health: 1000 }, 3)
  mixed.units.push({ ...landing({ health: 1000, airborne: false }, 5).units[0] })
  const enemy = army('b', 'troop', { health: 1000 }, 10)
  const battle = resolveBattle([mixed, enemy], 1)
  const firing = (round: number) =>
    battle.rounds[round].volleys
      .filter(({ attacker }) => battle.stacks[attacker].player === 'a')
      .map(({ firing }) => firing)
      .sort()
  expect(battle.rounds[0].turn).toBe(1)
  expect(firing(0)).toEqual([3])
  expect(firing(1)).toEqual([3, 5])

  // they lose their carrier in the opening volley, and still jump
  const carrier = { ...army('a', 'ship'), source: 'carrier' }
  const lost = resolveBattle([carrier, landing(), army('b', 'orbital')], 1)
  expect(lost.rounds.map(({ turn }) => turn)).toEqual([0, 1])
  expect(lost.winner).toBe('a')
})
test('the airborne flag of the unit reaches the battle', () => {
  const cadet = pirateUnits.find(({ name }) => name === 'TROOP_PIRATE_CADET_NAME')!
  expect(combatUnit(cadet).airborne).toBe(false)
  expect(combatUnit({ ...cadet, isAirborne: true }).airborne).toBe(true)
})
test('airborne gives nothing to the troops that already control the surface', () => {
  const enemy = { ...army('b', 'troop', { attack: 5 }, 20), landing: true }
  const survivors = (airborne: boolean) =>
    resolveBattle([army('a', 'troop', { airborne }, 20), enemy], 4).stacks.map(({ alive }) => alive)
  expect(survivors(true)).toEqual(survivors(false))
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
  expect(resolveBattle([organic, target], 2).rounds[0].recovered).toBe(3)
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

describe('organic regeneration', () => {
  const unit = { health: 100, regeneration: 20 }

  test('the wounded ship heals first and the rest brings back destroyed ships', () => {
    // 1000 of hull, 460 left: it recovers 20% of the 540 lost
    const front = { health: 60, shield: 0 }
    expect(regenerateGroup(unit, front, 5, 10)).toEqual({ health: 108, revived: 1 })
    expect(front.health).toBe(68)
  })

  test('never exceeds the initial group and never brings back a destroyed one', () => {
    const intact = { health: 100, shield: 0 }
    expect(regenerateGroup(unit, intact, 10, 10)).toEqual({ health: 0, revived: 0 })
    const full = { health: 1, shield: 0 }
    expect(regenerateGroup({ ...unit, regeneration: 100 }, full, 1, 10)).toEqual({
      health: 999,
      revived: 9
    })
    expect(full.health).toBe(100)
    const dead = { health: 0, shield: 0 }
    expect(regenerateGroup(unit, dead, 0, 10)).toEqual({ health: 0, revived: 0 })
  })

  const organic = (amount = 100, values: Partial<CombatUnit> = {}) =>
    army('organic', 'ship', { organic: true, attack: 20, health: 100, ...values }, amount)

  test('works for any race, more with the bonus, and only for organic ships', () => {
    const enemy = army('enemy', 'ship', { attack: 20, health: 100 }, 100)
    const recovered = (force: Force) => resolveBattle([force, enemy], 3).rounds[0].regeneration
    // the first round destroys 20 ships: 2000 of hull
    expect(recovered(organic())).toEqual([{ group: 1, shield: 0, health: 200, revived: 2 }])
    const fotox = { ...organic(), bonuses: [{ FLEET_HULL_REGENERATION_BONUS: 10 }] }
    expect(recovered(fotox)).toEqual([{ group: 1, shield: 0, health: 400, revived: 4 }])
    expect(recovered(organic(100, { organic: false }))).toEqual([])
    const troops = army('organic', 'troop', { organic: true, attack: 20, health: 100 }, 100)
    const landing = army('enemy', 'troop', { attack: 20, health: 100 }, 100)
    expect(resolveBattle([troops, landing], 3).rounds[0].regeneration).toEqual([])
  })

  test('ships that come back fight again', () => {
    const [first, second] = resolveBattle(
      [organic(), army('enemy', 'ship', { attack: 20, health: 1000 }, 100)],
      3
    ).rounds
    // 80 survivors and 2 more ships
    expect(first.regeneration[0].revived).toBe(2)
    expect(second.volleys.find(({ firing }) => firing === 82)).toBeDefined()
  })

  test('a ship that comes back gives no points, whoever destroyed it', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const battle = resolveBattle(
        [
          { ...organic(300), bonuses: [{ FLEET_HULL_REGENERATION_BONUS: 30 }] },
          army('b', 'ship', { attack: 20, health: 90 }, 90),
          { ...army('c', 'fighter', { attack: 20, health: 90 }, 90), side: 'b' }
        ],
        seed
      )
      const target = battle.stacks.find(({ player }) => player === 'organic')!
      const awards = battle.awards.filter(({ player }) => player !== 'organic')
      expect(battle.rounds.some(({ regeneration }) => regeneration.length > 0)).toBe(true)
      expect(awards.reduce((sum, { quantity }) => sum + quantity, 0)).toBe(
        target.initial - target.alive
      )
      expect(awards.every(({ quantity, points }) => quantity > 0 && points === quantity * 50)).toBe(
        true
      )
    }
  })

  test('takes the points back from the last ships to fall when several players fire', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { stacks, rounds, awards } = resolveBattle(
        [
          { ...organic(300), bonuses: [{ FLEET_HULL_REGENERATION_BONUS: 30 }] },
          army('b', 'ship', { attack: 20, health: 90 }, 90),
          { ...army('c', 'fighter', { attack: 20, health: 90 }, 90), side: 'b' }
        ],
        seed
      )
      const group = stacks.findIndex(({ player }) => player === 'organic')

      // Rebuild the result from the history: who destroyed each ship, in order.
      const fallen: string[] = []
      const revived: number[] = []
      let destroyed = 0
      for (const round of rounds) {
        for (const { attacker, victim, kills } of round.volleys) {
          if (victim === group) {
            fallen.push(...Array<string>(kills).fill(stacks[attacker].player))
          }
        }
        destroyed += round.casualties[group] ?? 0
        const back = round.regeneration.find((entry) => entry.group === group)?.revived ?? 0
        fallen.splice(fallen.length - back, back)
        if (back) {
          revived.push(back)
        }
      }

      const lost = stacks[group].initial - stacks[group].alive
      const returned = revived.reduce((sum, amount) => sum + amount, 0)
      expect(revived.length).toBeGreaterThan(1)
      expect(destroyed - returned).toBe(lost)
      expect(fallen).toHaveLength(lost)
      for (const player of ['b', 'c']) {
        const quantity = fallen.filter((name) => name === player).length
        expect(quantity).toBeGreaterThan(0)
        expect(awards).toContainEqual({ player, unit: 'ship', quantity, points: quantity * 50 })
        expect(stacks.find((stack) => stack.player === player)).toMatchObject({
          kills: quantity,
          points: quantity * 50
        })
      }
    }
  })

  test('ships that came back can be destroyed again', () => {
    const force = organic(10, { attack: 1 })
    const enemy = army('enemy', 'ship', { attack: 100, health: 1_000 }, 5)
    const { stacks, rounds, awards } = resolveBattle([force, enemy], 1)
    // 5 destroyed and 10% of the lost hull is not a whole ship: a wounded one returns
    expect(rounds[0].casualties).toEqual({ 1: 5 })
    expect(rounds[0].regeneration).toEqual([{ group: 1, shield: 0, health: 50, revived: 1 }])
    const destroyed = rounds.reduce((sum, { casualties }) => sum + (casualties[1] ?? 0), 0)
    expect(destroyed).toBeGreaterThan(10)
    expect(stacks[1]).toMatchObject({ initial: 10, alive: 0 })
    expect(awards).toEqual([{ player: 'enemy', unit: 'ship', quantity: 10, points: 500 }])
  })

  test('piercing gives no advantage against an organic ship and costs power', () => {
    const enemy = (values: Partial<CombatUnit>) => army('enemy', 'ship', values, 100)
    const left = (values: Partial<CombatUnit>) =>
      resolveBattle([organic(100, { attack: 25 }), enemy(values)], 3).stacks.find(
        ({ player }) => player === 'organic'
      )!.alive
    expect(left({ attack: 25, health: 100, piercing: true })).toBe(
      left({ attack: 25, health: 100 })
    )
    expect(left({ attack: 22, health: 90, piercing: true })).toBeGreaterThan(50)
  })

  test('the public report says how many ships came back', () => {
    const result = resolveBattle(
      [organic(), army('enemy', 'ship', { attack: 20, health: 100 }, 100)],
      3
    )
    const report = { planet: '', observers: [], claims: [], result }
    const [round] = cleanBattleReportFields(report).result.rounds
    expect(round.regeneration).toEqual(result.rounds[0].regeneration)
  })
})

describe('capture of ships', () => {
  const winner = (bonus: number, side = 'pirates') => ({
    ...army('pirate', 'ship', { name: 'Corsair', attack: 1e6, health: 1e6 }, 100),
    side,
    bonuses: [{ FLEET_CAPTURE_BONUS: bonus }]
  })
  const victims = (values: Partial<CombatUnit> = {}, amount = 10) =>
    army('victim', 'ship', { name: 'Frigate', attack: 0, capturable: true, ...values }, amount)

  it.each([
    [20, 10, 2],
    // the bonuses of the race and the heroes add up
    [50, 10, 5],
    // rounded down
    [20, 9, 1],
    [20, 4, 0],
    [0, 10, 0],
    [150, 10, 10]
  ])('with %i%% of bonus and %i destroyed ships, it captures %i', (bonus, amount, captured) => {
    const { captures } = resolveBattle([winner(bonus), victims({}, amount)], 1)
    expect(captures).toEqual(
      captured ? [{ player: 'pirate', unit: 'Frigate', amount: captured }] : []
    )
  })

  it('never captures a unit that is not capturable', () => {
    expect(resolveBattle([winner(100), victims({ capturable: false })], 1).captures).toEqual([])
  })

  it('needs to win the battle or the orbit', () => {
    // the enemy troops resist on the surface: a draw, but nothing else remains in orbit
    const draw = resolveBattle([winner(20), victims(), army('victim', 'troop')], 1)
    expect(draw).toMatchObject({ winner: null, captures: [{ amount: 2 }] })

    const loser = { ...victims(), bonuses: [{ FLEET_CAPTURE_BONUS: 100 }] }
    loser.units[0].unit.attack = 1e6
    loser.units[0].unit.health = 1e9
    const enemy = army('strong', 'ship', { attack: 1e9, health: 1e9, capturable: true }, 50)
    const lost = resolveBattle([loser, enemy], 1)
    expect(lost).toMatchObject({ winner: 'strong', captures: [] })

    // both sides have ships left
    const even = resolveBattle(
      [
        { ...winner(100), units: army('pirate', 'ship', { attack: 2e4, health: 1e6 }).units },
        victims({ health: 1e4 }, 1000)
      ],
      1
    )
    expect(even).toMatchObject({ winner: null, captures: [] })
    expect(even.awards).toHaveLength(1)
  })

  it('counts only the ships destroyed by the player with the bonus', () => {
    const ally = { ...winner(0), player: 'ally' }
    const { awards, captures } = resolveBattle([winner(100), ally, victims({}, 100)], 1)
    const destroyed = awards.find(({ player }) => player === 'pirate')?.quantity ?? 0
    expect(captures.reduce((sum, { amount }) => sum + amount, 0)).toBe(destroyed)
    expect(captures.every(({ player }) => player === 'pirate')).toBe(true)
  })
})
