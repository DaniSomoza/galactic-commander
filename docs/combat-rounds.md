# Combat rounds

Design for the [planetary battle resolver](battles.md#combat-boundary). All rounds belong
to the same simulation second. No new arrivals, departures or perk changes enter mid-fight.
The current game does not run combat. Numeric examples use provisional balance values.

## Who can attack whom

Read across from the attacker. Only living enemies are legal targets. Invisibility has
no effect in combat. A fighter transported in a carrier fights as an individual unit.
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

Keep one defense production line. The catalog currently has a single DEFENSE subtype.
Assign every existing defense (including the Pirate Laser Cannon) an explicit orbital
or ground subtype in assets and persisted data before enabling combat.

## Opening sequence

Check for an uncontested result first. Every phase uses the same encounter and points
ledger. The report shows the opening volley separately from the 100 regular rounds.

| Phase        | Who fires                                                                          | Who can be hit                                                                 |
| ------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Turn 0       | Only orbital defenses, one salvo per battery                                       | All enemy ships are eligible, including stationed ships, fighters and cruisers |
| Round 1      | All surviving ships, both defense classes, defending troops and airborne attackers | All legal targets, including landing troops                                    |
| Rounds 2–100 | All surviving combatants                                                           | All legal targets                                                              |

Turn 0 happens once per battle regardless of fleet count. Each battery picks a random
target under the usual rules. It does not fire a full salvo at every ship. Settle kills
before committing round 1 fire. Ships destroyed in turn 0 never shoot. Surviving orbital
defenses can shoot again in round 1. Skip the volley if no eligible ships exist.

**Landing rule.** Classify troops by source at arrival. Stationed troops and
arrivals on the planet owner's side defend immediately. Other arriving troops must
land, including same-second deployments, regardless of mission label. On an unowned
planet all arriving troops land, even with a friendly garrison. This prevents bypassing
the delay by splitting off a deployment. Only troops with `isAirborne` skip the delay
on attack. They retain troop targeting rules. Once admitted to combat, troops are
individual targets and survive or die independently of their carrier.

## One round

There is no initiative stat. Freeze the firing roster at the start of each phase.
Keep committed attacks separate from the live target pool. For example, two enemies
capable of killing each other in one hit both fire and die, in either processing order.
If no legal target remains when a committed salvo resolves, it deals zero damage.

1. **Commit fire.** Every eligible living unit with positive attack and a legal target at the
   opening of the round commits one salvo worth its effective attack. Freeze each
   player's bonuses at the encounter second. Apply the relevant attack, shield and
   health percentages once to base stats, rounding down to integers. Start battle at
   full effective shield and health. Carry remaining values between rounds.
2. **Shuffle the committed salvos** across all sides together. A destroyed attacker
   still fires its committed salvo. This models simultaneous fire while giving each
   lethal hit a unique owner. Within a phase, no side, fleet size or ID gets priority.
3. **Choose a random living enemy** from all legal targets at impact. Give each unit
   weight equal to its base resource cost (minimum one). A stack's weight is its living
   count times this weight. Draw proportionally, then uniformly within the chosen stack,
   including wounded units. Never draw a fleet, player or side first. Splitting a stack
   into fleets cannot buy extra chances to shoot or divert fire.
4. **Apply damage** to that individual. Deplete shield first, then health. A unit with
   `hasShieldPiercing` or its class's active piercing bonus bypasses the entire shield
   on every impact. Deduct only the hull or health consumed. Zero hull or health kills
   even with shield remaining. A bypassed shield absorbs none of the excess. Track wounds per individual
   and source. At zero health remove the target immediately from future draws and
   credit the lethal hit under [destruction points](battles.md#destruction-points).
5. **Transfer part of the excess** after a kill. Use a 20% loss per
   jump. The next impact deals `floor(unspentDamage × 80 / 100)`. Draw another legal
   living enemy. Repeat until damage runs out or no legal target remains. Shield to
   hull on the same target incurs no penalty. Never reset damage or bank it. Each extra
   draw requires a kill, bounding impacts by committed salvos plus casualties.
6. **Finish every committed salvo** before checking victory. Record totals by player,
   source and unit type, including shield and health damage, transfer losses, recovery,
   casualties, kills, points and survivors. Preserve sufficient inputs to replay hits.

## Recovery between rounds

Proposed timing is once between consecutive regular rounds, after casualties and
termination checks. No recovery between turn 0 and round 1, after the final round or
for destroyed units. Recover each eligible pool separately up to its effective maximum.

- Ships, troops and defenses use their respective shield regeneration bonus.
- Troops can also restore health using their health regeneration bonus.
- Organic ships have zero shield even with shield bonuses. Their hull regenerates
  through `FLEET_HULL_REGENERATION_BONUS`. Piercing still damages this hull normally.
  Ordinary ship hulls and defense health receive no such recovery.

The engine's percentage bonuses start at 100. Propose a rate of
`max(0, computedPercentage - 100)` percent of the effective maximum, rounded down.
With no bonus recovery is zero. With Fotox's +20%, a surviving organic ship at 350
of 1000 hull enters the next round at 550. At 950 it recovers only 50. At zero it dies.
Keep the round cap even when regeneration offsets every hit.

## Random draws at scale

Use a server-controlled seed fixed for the encounter, canonical input order and a
versioned random generator. Save the seed and rules version internally before resolution.
Retries replay the same shuffle, targets, wounds and kill credit. Keep source identity
for settlement. For large fleets sample remaining committed counts without replacement
to generate the shuffle and group identical health states. Never aggregate attack into
one shot per stack or persist a database document per hit.

Weight whole stacks. For each target class, keep running totals by side and stack,
with each side's stacks contiguous. Subtract the shooter's side from each legal class
total. Draw by weight across those classes and skip the friendly interval when mapping
the draw to a stack. A cumulative weight tree supports lookup and casualty updates
in logarithmic time in the stack count. A wound leaves the weight unchanged. Avoid
rescanning all units or retrying random friendly targets. Uniform sampling uses the
same counts with weight one. Benchmark both before release and select one rule per
rules version. Never switch based on battle size or server load.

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
  260 health each. After the first kill, 425 excess becomes 340. After the second,
  65 becomes 52. The third fighter loses 15 shield and 37 health, leaving 223 health.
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
