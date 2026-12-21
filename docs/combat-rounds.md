# Combat rounds

Design for the [planetary battle resolver](battles.md#combat-boundary). All rounds belong
to the same simulation second. No new arrivals, departures or perk changes enter mid-fight.
The targeting weights, damage model and defense classification below are proposals for
playtesting. The current game does not run combat.

## Who can attack whom

Read across from the attacker. Only living enemies are legal targets. Invisibility has
no effect in combat. A fighter transported in a carrier fights as an individual unit.
Remove observing probes before classifying combatants.

| Attacker    | Troops | Fighters | Cruisers | Other ships | Defenses |
| ----------- | ------ | -------- | -------- | ----------- | -------- |
| Troops      | Yes    | Yes      | Yes      | No          | No       |
| Fighters    | Yes    | Yes      | Yes      | Yes         | Yes      |
| Cruisers    | Yes    | Yes      | Yes      | Yes         | Yes      |
| Other ships | No     | Yes      | Yes      | Yes         | Yes      |
| Defenses    | No     | Yes      | Yes      | Yes         | Yes      |

Use the unit type and subtype. Heroes follow their base class. Other ships include
frigates, destroyers, carriers, battle stations and non-observing probes. Provisionally
give planetary defenses the same reach and vulnerabilities as other ships. This means
a surviving cannon and hostile infantry alone can block a claim in a draw. Confirm this
choice before enabling defenses.

## One round

1. **Commit fire.** Every living unit with positive attack and a legal target at the
   opening of the round commits one salvo worth its effective attack. Freeze each
   player's bonuses at the encounter second. Apply the relevant attack, shield and
   health percentages once to base stats, rounding down to integers. Start battle at
   full effective shield and health. Carry remaining values between rounds.
2. **Shuffle the committed salvos** across all sides together. A destroyed attacker
   still fires its committed salvo. This models simultaneous fire while giving each
   lethal hit a unique owner. No fixed priority for defenders, large fleets or lower IDs.
3. **Choose a random living enemy** from all legal targets at impact. Give each unit
   weight equal to its base resource cost (minimum one). A stack's weight is its living
   count times this weight. Draw proportionally, then uniformly within the chosen stack,
   including wounded units. Never draw a fleet, player or side first. Splitting a stack
   into fleets cannot buy extra chances to shoot or divert fire.
4. **Apply damage** to that individual. Deplete shield first, then health. A piercing
   attack bypasses shield and spends damage only on health. Track wounds per individual
   and source. At zero health remove the target immediately from future draws and
   credit the lethal hit under [destruction points](battles.md#destruction-points).
5. **Spend excess damage** on another random legal enemy using the same rules. Stop
   when the salvo is exhausted or no valid enemy remains. Never reset damage, cross
   a targeting restriction or bank unused damage. Each extra draw requires a kill,
   so total impacts are bounded by committed salvos plus casualties.
6. **Finish every committed salvo** before checking victory. Record round totals by
   player, source and unit type, including shield and health damage, casualties, kills,
   points and survivors. Store enough information to replay individual hits internally.
   No automatic shield refill, healing or resurrection in this baseline. Define special
   effects, regeneration, capture and lasting damage between encounters separately.

Use a server-controlled seed fixed for the encounter, canonical input order and a
versioned random generator. Save the seed and rules version internally before resolution.
Retries replay the same shuffle, targets, wounds and kill credit. Keep source identity
for settlement. For large fleets sample remaining committed counts without replacement
to generate the shuffle and group identical health states. Never aggregate attack into
one shot per stack or persist a database document per hit.

## When combat ends

Check before the first salvo and after every complete round, in this order.

1. Zero sides with surviving units means mutual destruction and a draw. One surviving
   side wins, even if it has no troops. A side is defeated only at zero surviving units.
2. With several sides still alive after round 100, declare a round-limit draw. A sole
   survivor on round 100 still wins.
3. If no living attacker anywhere can damage a legal enemy, declare a stalemate.
   Troops against frigates alone draw immediately. Add an enemy cruiser and continue
   as long as any legal attack remains. An idle side stays in contention.

Draws preserve survivors and all earned points. Nobody wins a colony or collection.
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
  260 health each. It destroys two and deals 150 to a third, leaving it at 125 health.
  Both destroyed fighters still fire this round.
- Seven Star Fighters cost 2100 resources and 735 energy, opening with 1155 attack.
  The Brigantine costs 2800 resources and 750 energy
  and has 2140 combined durability. Five fighters fire in round two for another 825,
  leaving the frigate at 160. Even if its second salvo kills three, two can still fire
  for 330 in round three. The frigate falls. This unmodified example shows why fixing
  wasted damage alone cannot prevent fighters dominating some matchups.

A useful test for this matchup is a hypothetical attack of 150 instead of 165. At most
14 fighter salvos land across three rounds (7 + 5 + 2). They deal at most 2100 damage,
leaving at least 40 durability on the frigate. Its three salvos deal up to 2100 against
1925 total fighter durability and destroy all seven. This is a sensitivity test only.
A small change reverses the result, so avoid a blanket fighter penalty based on one duel.

Before tuning, compare equal-resource and equal-energy fleets separately across many
seeds. Include pure fighters, cruisers, heavy ships, troops, mixed escorts and heroes.
Measure win and draw rates, surviving resource value, rounds and mission success.
Check whether adding fighters improves every composition. If so, tune base stats or
costs first. Repeat with upgrades, three sides and split fleets. Keep deterministic
fixtures for mutual kills, wounded targets, piercing, a forbidden overflow target,
a round-100 victory, multiple attackers sharing a victim and settlement retries.
