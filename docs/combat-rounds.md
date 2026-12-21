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

Keep one defense production line. The Pirate Laser Cannon is orbital.
The migration updates existing cannons. Legacy DEFENSE defaults to orbital. Ground
defenses can be tested using custom units until the catalog contains one.

## Opening sequence

Check for an uncontested result first. Every phase uses the same encounter and points
ledger. The report shows the opening volley separately from the 100 regular rounds.

| Phase        | Who fires                                                                          | Who can be hit                                                                 |
| ------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Turn 0       | Only orbital defenses, one salvo per battery group                                 | All enemy ships are eligible, including stationed ships, fighters and cruisers |
| Round 1      | All surviving ships, both defense classes, defending troops and airborne attackers | All legal targets, including landing troops                                    |
| Rounds 2–100 | All surviving combatants                                                           | All legal targets                                                              |

Turn 0 happens once per battle regardless of fleet count. Each battery group divides
its fire between legal targets using the normal allocation rules. Settle kills
before committing round 1 fire. Ships destroyed in turn 0 never shoot. Surviving orbital
defenses can shoot again in round 1. Skip the volley if no eligible ships exist.

**Landing rule.** Classify troops by source at arrival. Stationed troops and
arrivals on the planet owner's side defend immediately. Other arriving troops must
land, including same-second deployments, regardless of mission label. On an unowned
planet all arriving troops land, even with a friendly garrison. This prevents bypassing
the delay by splitting off a deployment. Only troops with `isAirborne` skip the delay
on attack. They retain troop targeting rules. Once admitted to combat, troops are
grouped separately and survive or die independently of their carrier.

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
   group only counts its eligible troops in round 1. Orbital fire cannot hurt these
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
termination checks. No recovery between turn 0 and round 1, after the final round or
for destroyed units. Recover each eligible pool separately up to its effective maximum.

- Ships, troops and defenses use their respective shield regeneration bonus.
- Troops can also restore health using their health regeneration bonus.
- Organic ships have zero shield even with shield bonuses. Their hull regenerates
  through `FLEET_HULL_REGENERATION_BONUS`. Piercing still damages this hull normally.
  Ordinary ship hulls and defense health receive no such recovery.

The engine's percentage bonuses start at 100. Use a rate of
`max(0, computedPercentage - 100)` percent of the effective maximum, rounded down.
With no bonus recovery is zero. With Fotox's +20%, a surviving organic ship at 350
of 1000 hull enters the next round at 550. At 950 it recovers only 50. At zero it dies.
Keep the round cap even when regeneration offsets every hit.

## Random draws at scale

Version 2 uses canonical group order and the server seed for deterministic replay.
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

- Ten Pirate Scrap Fighters cost 1200 resources. Alongside one Brigantine costing 2800,
  they attract 1200 / 4000 (30%) of initial shots from an enemy cruiser, versus
  10 / 11 (90.9%) under uniform selection by unit. Splitting them ten ways changes
  neither probability.
- A Pirate Brigantine fires 700 damage at fresh Pirate Star Fighters with 15 shield and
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
