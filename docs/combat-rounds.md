# Combat rounds

Design for the [planetary battle resolver](battles.md#combat-boundary). All rounds belong
to the same simulation second. No new arrivals, departures or perk changes enter mid-fight.
The game and browser simulator share these rules. Balance values remain provisional.

## Who can attack whom

Read across from the attacker. Only living enemies are legal targets. Invisibility has
no effect in combat. A fighter transported in a carrier joins its own fighter group.
Remove observing probes before classifying combatants.

| Attacker         | Troops | Fighters | Cruisers | Other ships | Orbital defenses | Ground defenses |
| ---------------- | ------ | -------- | -------- | ----------- | ---------------- | --------------- |
| Troops           | Yes    | Yes      | Yes      | No          | Yes              | Yes             |
| Fighters         | Yes    | Yes      | Yes      | Yes         | Yes              | No              |
| Cruisers         | Yes    | Yes      | Yes      | Yes         | Yes              | No              |
| Other ships      | No     | Yes      | Yes      | Yes         | Yes              | No              |
| Orbital defenses | No     | Yes      | Yes      | Yes         | No               | No              |
| Ground defenses  | Yes    | No       | No       | No          | No               | No              |

Heroes follow their base class. Other ships include frigates, destroyers, carriers,
battle stations and non-observing probes. Defense rules take precedence over the
general reach of fighters and cruisers. Infantry can destroy an orbital battery that
cannot fire back. Ships alone cannot clear ground defenses. Defenses never count as
troops for surface control.

Keep one defense production line. The Pirate Laser Cannon is a ground defense. The other races
have ground and orbital defenses.

## Opening sequence

Check for an uncontested result first. Every phase uses the same encounter and points
ledger. The report shows the opening volley separately from the 100 regular rounds.

| Phase        | Who fires                                                                                  | Who can be hit                                                                 |
| ------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Turn 0       | Only orbital defenses, one salvo per battery group                                         | All enemy ships are eligible, including stationed ships, fighters and cruisers |
| Round 1      | All surviving ships, both defense classes, troops on the controlling side, airborne troops | All legal targets, including landing troops                                    |
| Rounds 2–100 | All surviving combatants                                                                   | All legal targets                                                              |

Turn 0 happens once per battle regardless of fleet count. Each battery group divides
its fire between legal targets using the normal allocation rules. Settle kills
before committing round 1 fire. Ships destroyed in turn 0 never shoot. Surviving orbital
defenses can shoot again in round 1. Skip the volley if no eligible ships exist.

**Landing rule.** Only troops on the [controlling side](battles.md#surface-control-and-settlement)
and **airborne** troops can fire in round 1. All other troops wait until round 2.
Airborne troops do not fire in turn 0, and the ability has no effect when they defend.
They survive or die independently of their carrier.

## One round

There is no initiative stat. Freeze the firing roster at the start of each phase.
Keep committed attacks separate from the live target pool. For example, two enemies
capable of killing each other in one hit both fire and die, in either processing order.
If no legal target remains when a committed salvo resolves, it deals zero damage.

1. **Form groups.** Combine units with the same side, owner, type and effective stats
   across fleets and garrisons. Freeze bonuses once at encounter start. Keep a manifest
   of sources for settlement and the round 1 landing restriction.
2. **Commit and shuffle.** Freeze eligible counts and shuffle groups with the battle
   seed. A destroyed group still fires at its committed strength. A mixed infantry
   group only counts its eligible troops in round 1. Airborne troops always form their own group. Orbital fire cannot hurt these
   troops before the first round.
3. **Allocate fire.** Split each salvo into at most 100 equally sized packets of whole
   weapons, giving the first packets one extra weapon for any remainder. Draw a legal
   living enemy group for each packet, weighted by living quantity times unit cost
   (minimum cost one). Combine packets aimed at the same target. For example, 100
   fighters could split 20/50/30 between three targets. A single hero fires one weapon.
4. **Focus damage.** Hit the wounded unit first, then as many full units as possible.
   Apply shields before health for each unit unless the weapon pierces shields. Kill
   at zero health even if shield remains. Keep at most one wounded survivor per group.
   Full kills inside a group incur no transfer penalty. Credit each kill's full cost
   to the player delivering it, even in defeat.
5. **Redirect excess.** Resolve every primary allocation first. Pool unused damage
   from destroyed groups in this salvo only. If a legal enemy remains, apply
   `floor(excess × 0.8)` to one newly drawn target. Repeat on group destruction.
   Never reuse damage across salvos. If there are no targets, discard the remainder.
6. **Settle.** After all salvos, check victory. At battle end, distribute each group's
   survivors proportionally to its original sources with seeded cumulative rounding.
   A separate random stream keeps the targeting and firing order independent of the
   number of fleets. Every survivor belongs to exactly one source.

## Recovery between rounds

Recovery runs once between consecutive regular rounds, after casualties and
termination checks. There is no recovery between turn 0 and round 1, or after the final round.
Two different rules exist:

|                           | Normal recovery                               | Organic ships                                     |
| ------------------------- | --------------------------------------------- | ------------------------------------------------- |
| What recovers             | Shields of any unit, and health of the troops | Hull of the group                                 |
| Percentage of             | The **maximum** shield or health of one unit  | The hull **lost** by the whole group              |
| Without bonuses           | Nothing                                       | 10%                                               |
| Who recovers              | Only the wounded unit of each group           | The wounded ship, and then the destroyed ones     |
| Destroyed units come back | Never                                         | Yes, while one ship of their group is still alive |

Hulls of the other ships and health of the defenses never recover. The round cap stays even when
the recovery offsets every hit.

### Normal recovery

Each class uses its own bonuses: shield regeneration for ships, troops and defenses, and health
regeneration for troops. The engine's percentage bonuses start at 100, so the rate is
`max(0, computedPercentage - 100)` percent of the effective maximum, rounded down. Each pool
recovers separately and never exceeds its maximum.

### Organic ships

Organic ships have zero shield, even with shield bonuses. Piercing damages their hull like any
other weapon, so it gives no advantage against them.

- **Rate:** 10% for every organic ship of any player (`ORGANIC_REGENERATION_RATE`), plus
  `FLEET_HULL_REGENERATION_BONUS`, up to 100%. The fotox have +10%, so they start with 20%.
- **What it recovers:** that percentage of all the hull lost by the group since the start of the
  battle, rounded down. The wounded ship heals first. The rest brings back destroyed ships.
- **Example:** 10 ships of 1000 hull, with 6 left and one of them at 400. The group lost 4600 and
  recovers 920 with 20%. The wounded ship is complete again, and another one returns with 320.
- **Ships that come back** fire in the next round.
- **Limits:** a group never has more ships than at the start, and a group without ships left does
  not recover. After the last round nothing recovers, so the losses at that moment are final.
- **Points:** a ship that comes back gives no points. The last ships to fall return first, and
  whoever destroyed them loses those points. The points of a battle match the final losses, so
  nobody earns more by destroying the same ship twice.
- **Report:** each turn shows the ships destroyed in it and the ones that came back after it. The
  totals of the battle only count the final losses. For example, 10 ships that lose 5, recover 2 and
  lose 3 more end with 4: the turns show 8 destroyed and 2 recovered, and the totals show 6 losses.

## Random draws at scale

The resolver uses canonical group order and the server seed for deterministic replay.
The number of draws depends on groups and the packet cap. A million identical ships
against one enemy type take one primary impact per side per round. Each additional
jump requires eliminating a group. With G distinct groups, scanning legal targets
can still cost O(G²) per round for a fixed packet cap. Benchmark many players and
types separately from large quantities of identical ships.

## When combat ends

The only outcomes are **victory** and **draw**. Check before turn 0, after turn 0 and after each regular round, in this order.

1. Zero sides with surviving units means mutual destruction and a draw. One surviving
   side wins, even if it has no troops. A side is defeated only at zero surviving units.
2. With several sides still alive after round 100, declare a round-limit draw. A sole
   survivor on round 100 still wins.
3. Declare a stalemate only if no living attacker can damage a legal enemy even
   after landing. An empty turn 0 or round 1 alone cannot end a battle. Two groups
   of newly arrived infantry can first exchange fire in round 2.
   Troops against frigates alone draw immediately. Add an enemy cruiser and continue
   as long as any legal attack remains. An idle side stays in contention.

Draws preserve survivors and all earned points. Nobody wins a colony or collection.
The report can highlight partial achievements such as eliminating all opposing
ships while enemy troops survive against friendly frigates. The result remains a draw.
No partial claim is awarded.
Apply [mission outcomes](battles.md#applying-the-result) only after resolution. A winning
side still needs surviving allied troops to claim a planet.

## Fighter swarms and balance

There are two distinct advantages to massing cheap units. They can absorb too many
target rolls and waste most of a heavy weapon's damage. Weighting by cost addresses
the first. Carrying excess damage addresses the second. Neither guarantees balanced
stats. Weighting also exposes expensive heroes to more fire, which needs playtesting.

- Ten Pirate Scrap Fighters cost 1200 resources. Alongside one Brigantine costing 1000,
  they attract 1200 / 2200 (54.5%) of initial shots from an enemy cruiser, versus
  10 / 11 (90.9%) under uniform selection by unit. Splitting them ten ways changes
  neither probability.
- A ship fires 700 damage at fresh fighters with 15 shield and
  260 health each. Two fighters consume 550 damage. The third loses 15 shield
  and 135 health, leaving 125 health. If the group only had two fighters, the 150
  excess could instead deliver 120 damage to another eligible group.
  Both destroyed fighters still fire if they committed a salvo in this phase.
- Compare the 20% baseline with 0% and 10% in balance tests. A higher loss makes swarms better
  at absorbing powerful shots. A per-jump penalty can be particularly costly for heroes.

## Balance by mission and opponent

Compare fleets with equal resource, energy or production budgets in separate tests
across many seeds. Include pure fighters, cruisers, heavy ships, troops, mixed escorts and heroes.
Measure win and draw rates, surviving resource value, rounds and mission success.
Check whether adding fighters improves every composition. If so, tune base stats or
costs first. Repeat with upgrades, three sides and split fleets. Keep deterministic
fixtures for mutual kills, wounded targets, piercing, a forbidden overflow target,
a round-100 victory, multiple attackers sharing a victim and settlement retries.

Also test a turn-0 wipe, a landing-only first round, airborne attackers, mixed
garrisons and arrivals, shielded deaths, recovery caps and organic ships. Compare
reinforcement and rebuild times across repeated battles. Production time affects
replacement rates, while the actual duel depends on the units already present.

Evaluate the same unit in scenarios that exercise its abilities. Keep the opposing
force and budget fixed when comparing alternatives within a scenario.

| Ability         | Scenario                                                               | What to measure                                                                                                 |
| --------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Speed           | Race reinforcements to a target, alone and with a slower escort        | Arrival margin and mission success. The slowest independently flying ship limits fleet speed.                   |
| Invisibility    | Send the same visible fleet against players with and without detection | Composition concealed before arrival and how that affects the defender's response. Fleet arrival stays visible. |
| Shield piercing | Face shield-heavy ships and then shieldless organic Fotox ships        | Hull damage, kills and rounds to victory. Against unshielded targets, piercing grants no extra damage.          |

Travel and information advantages require mission scenarios outside the round resolver.
A specialist can justify a high cost and long build time through a decisive advantage in
one of these situations even with a low win rate in direct combat.
