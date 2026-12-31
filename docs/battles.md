# Planetary battles

The [implementation notes](combat-implementation.md) identify current and future rules.
For attacks and colonization, gather arrivals, resolve combat, then apply mission outcomes.
See [attack](game.md#attack) and [colonization](game.md#colonization).

## One planet, one second, one battle at most

The key is the destination planet and **simulation second**. A batch,
a fleet, a mission type and a pair of players are all too narrow. Three unrelated players
fight in one encounter with three sides. A player with two fleets has one side and two
separate manifests. Allies share a side but retain ownership of their units and cargo.

### Example

At 12:00:05, A has a garrison on an unowned planet. B arrives to colonize with ships
and troops. C arrives to deploy. D arrives with a second colonization fleet.

| Situation                                                 | Participants and result                                                                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Nobody is allied                                          | A, B, C and D form four sides in one battle.                                                   |
| B and C are allies                                        | Three sides fight. C reinforces B while retaining ownership of its units.                      |
| B and C win, B has only ships and C has a surviving troop | B can establish the colony if eligible. C's troop provides surface control.                    |
| B and C win with only ships between them                  | No colony. B returns and C's surviving deployment stays.                                       |
| Only B and D arrive, both allied, on an empty planet      | Their side wins immediately. At most one eligible claimant settles.                            |
| D wins with troops and a free colony slot                 | D claims the planet. Only surviving units land or return.                                      |
| Only C arrives                                            | Deployment alone starts no battle, even with A present.                                        |
| D arrives one second later                                | Reevaluate from the committed state, including any new owner. Never reopen the earlier battle. |

Changing the order in which the engine reads the fleets must not change these results.
The examples assume the proposed policies below. See the [round rules](combat-rounds.md).

## Where the engine changes

After production, research and builds, `processSecond` groups all
`FINISH_FLEET_UNITS_TASK` events in one arrival phase under the engine lock.
Fleet departures follow it. A completed build available before arrivals
can fight. A departure later in the second must revalidate the surviving garrison.

1. **Close arrivals.** Collect every due fleet finish for this second before applying
   any mission. Validate the fleet identity, current event, owner, route and
   arrival time. Exclude cancelled, duplicate and superseded events. Group the valid inbound
   legs by destination. An arrived fleet is committed to that group and unavailable for
   other orders. Keep its units out of the garrison until settlement.
2. **Prepare every planet.** Load all positive garrison quantities from `PlayerUnits`,
   including foreign players, troops and defenses. Include every stationary orbit and each eligible arrival once. Freeze
   sides, ownership, all active player bonuses and the rules version before resolving any
   planet. Include players who submitted no command. Bring affected resource balances up
   to the simulation second once, including the stock of a passive owner or of a neutral planet before any transfer.
3. **Resolve every encounter.** Every planet with a triggering arrival uses the same
   resolver, including uncontested colonizations. Before the orbital volley, check the
   surviving sides before selecting targets. One side wins immediately without attacks,
   losses or points. Zero sides means no winner. With multiple sides, resolve combat.
   A planet with no trigger simply processes peaceful arrivals. Freeze all outcomes
   before granting any mission success so losing a global bonus at one planet cannot
   change a simultaneous battle elsewhere.
4. **Settle missions.** Apply each planet's outcome in stable planet ID order. Within a
   planet use stable arrival event IDs for competing claims. Recheck mutable limits at
   settlement. If a player wins on two planets with one colony slot left, only the first eligible
   claim succeeds. Finish all settlements before processing fleet departures or advancing
   the simulation checkpoint.
5. **Process departures.** Use the settled state, including reinforcements, losses,
   changed owners and cargo already unloaded. The next second starts a distinct encounter
   even at the same planet.

### Closing the second across batches

`gameEngine` can revisit the same second during catch-up. Immediate commands can run
at the last checkpoint. `getFleetDuration` truncates to whole seconds and a child created
after its phase can currently run in a later batch at the same timestamp.

For example, the closest distinct planets are 70,000 distance units apart. At a hypothetical
effective speed of 100,000, the ratio is 0.7 seconds. Truncation yields zero. A departure
at 12:00:05 would create an arrival for 12:00:05 after that destination's battle phase
had closed. A second batch at that timestamp is still the same simulation second.

**Minimum flight time.** After validating the speed, use
`Math.max(1, Math.trunc(distance / fleetSpeed))` seconds before converting to milliseconds.
For example, 0.7 seconds becomes 1, while 7 and 7.9 seconds both yield 7.
Adding one unconditionally would increase both longer trips to 8 seconds.
Only if a valid flight would round to zero, schedule its arrival for the next
second. This includes returns. Do not add a second to ordinary flights or change other
task types. Use the same rule for travel estimates and stored times. Reject invalid
speeds as today. Only the engine may create arrivals. Drain or migrate legacy zero-duration legs
before rollout. This makes the set of arrivals complete when the phase opens. A late
command can still depart immediately but cannot add a participant to a closed second.
An unexpected overdue finish for a settled key requires reconciliation, never a second
battle or a silent dismissal of a live fleet.

## Who fights

Separate **triggering combat** from **participating in combat**. Deployments and
returns reinforce their owner's side whenever another arrival triggers combat.
Record outbound exploration probes separately as observers before counting sides.

| Source                       | Can trigger? | If a battle occurs                          | After resolution                                   |
| ---------------------------- | ------------ | ------------------------------------------- | -------------------------------------------------- |
| Stationed forces             | No           | Fight for their owner's side                | Survivors stay with that owner                     |
| Colonization                 | Yes          | Fight for the sender's side                 | Evaluate the claim or return survivors             |
| Deployment                   | No           | Reinforce the sender's side on arrival      | Land at home or stay in orbit with cargo           |
| Returning leg of any mission | No           | Same as deployment                          | Apply deployment rules at the original origin      |
| Outbound exploration         | No           | Observe only                                | Explore after settlement and return the probe      |
| Transport resources          | No           | Fight for the sender                        | Deposit surviving cargo up to the order and return |
| Conquest arrival             | No           | Same as deployment                          | Stay deployed and start the countdown if allowed   |
| Conquest expiry              | Yes          | It has no units of its own. Everyone fights | Transfer the planet or fail                        |
| Attack                       | Yes          | Fight for the sender’s side                 | Return with eligible loot after victory            |
| Future theft                 | To decide    | Define explicitly per mission               | Allocate stock only after combat                   |

A return always takes precedence over its original mission type. No encounter starts
solely because rival garrisons coexist. An empty owner contributes no phantom forces.
Colonization alone cannot trigger combat on an occupied planet. Its fleet still participates if another arrival triggers combat. On an unowned
planet, resolve combat before checking the claimant's remaining colony slots. A player can win
and still have to return because the last slot is gone.

**Independent garrisons.** An [initial garrison](game.md#initial-garrisons), or a surface garrison or orbital
fleet whose player no longer exists, fights as a separate side without player bonuses. Its report-local NPC label is also used during
exploration. Persist its casualties while preserving the original owner reference.
It can inflict losses, but has no account to receive reports, ranking points or perks.
Living players still earn the normal points for destroying its units.

**Alliances.** Resolve
membership from trusted game state at the opening of the arrival phase. Give allied players
one alliance side and each unaffiliated player a separate player side. Keep the mapping
fixed for every round and any replay. No friendly fire. Contributions, bonuses, losses,
reports and mission rights remain attributable to individual players. Diplomacy is outside this iteration.

## Battle observers

An outbound **exploration** probe arriving at the battle planet in the exact simulation
second grants its sender access to the battle report. Use the arrival time, regardless of
when the worker processes it. A probe one second early or late only has its normal
[exploration report](game.md#exploration-reports), if any. A probe carried on a different mission does not grant observation.

- Record each observer and their probe in the arrival group. Keep probes out of the
  combat input. They cannot trigger a fight, create a side, be targeted, take losses,
  control the surface or earn destruction points. Exploration and the return trip
  proceed normally. The returning leg follows the ordinary return rules.
- With no trigger, there is no battle report. With a trigger, even a one-side victory
  produces a result that can be observed. Freeze observer identities before resolution.
- Deliver one battle report per encounter and recipient, including on retries. Several
  probes from the same player give no additional access. List that player once with the
  observing probes. If their garrison also fights, show both roles. Only their combat
  forces affect the result. Each exploration keeps its own [rules for the exploration report](game.md#exploration-reports).
- Combatants and observers see who observed and the probe unit used. They can inspect
  sides, players, initial forces, every unit type and count including invisible units, effective stats,
  **all active bonuses of each participating player at the battle second**, rounds,
  losses, survivors, points and mission outcomes. Both roles receive the same complete
  battle information even without detection. The report grants
  no access to live orders, unrelated research or private balances.

**Example.** A arrives to attack at 12:00:05. B's probe arrives at the same instant.
Without defenders, A wins immediately and collects. B sees the result and A sees B
listed with the probe. If C deploys at 12:00:05 on an opposing side, C fights A in
that same battle. B still observes. Another probe arriving at 12:00:06 cannot see it.

## Incoming fleets and visibility

**Fleet overview.** The dashboard, the ships, the galaxy and the planets sections list the player's flights, its units deployed on other
planets and the incoming fleets of other players (`GET /fleet/incoming`). It shows an incoming
foreign fleet once it has departed if the viewer owns the destination or has at least one unit
stationed there, on the surface or in orbit. A foreign fleet leaving such a planet is shown as
outgoing until it lands (a flight between two watched planets is incoming). This includes unowned planets. Exploration history,
alliance membership alone, an empty garrison and ships still en route do not qualify. The list
is refreshed periodically and when a fleet lands. Each entry shows the sender, the mission, the
origin and destination, the arrival time and countdown. Expanding the fleet shows the visible
manifest. Fleets of the viewer's alliance share their cargo and all their units. Other fleets
never show their cargo and follow the table below. Seeing an incoming fleet alone grants no
battle report.

The same endpoint returns the units of other players already on those planets: fleets in orbit
and units on the surface, including independent garrisons of deleted players. They follow the
same rules: allies share everything, other players never show their cargo and hide the units
the viewer cannot detect.

| Situation                                  | What the viewer sees                                                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visible fleet, ordinary units              | Incoming fleet and the visible units with quantities                                                                                                  |
| Visible fleet, some or all units invisible | The fleet and countdown remain visible. Show ordinary units normally and an unknown-unit marker for hidden units. Hide type, quantity and attributes. |
| Temporary unit detection active            | Reveal hidden unit types, quantities and attributes to the eligible viewer                                                                            |
| Optional whole-fleet stealth active        | Suppress the incoming fleet entirely, including the countdown, list counts and notifications                                                          |

Unit invisibility and whole-fleet stealth are independent. The existing exploration report
already checks `STEALTH_FLEETS_DETECTION_BONUS`, which nothing gives for now. A future activatable detection special
would provide temporary unit detection only to selected races. An observer gains no
detection by sending more probes. Whole-fleet stealth is an **optional balance proposal**,
only through an activated special with a long cooldown. The existing Ghosts bonus must
not imply permanent concealment. Unit detection does not automatically reveal a cloaked
fleet. Whether to ship this power and how to counter it remain open. Concealing travel
does not remove a force from combat or anonymize a battle observer.

Apply detection only to incoming fleets and exploration reports. Filter live manifests
on the server using current detection. Freeze exploration visibility when the exploration
snapshot is taken. Later activation or expiry cannot change that snapshot. A probe can
therefore receive a masked exploration report and a complete battle report for the same
second. Never use detection to filter battle information.

## Combat boundary

Keep orchestration in the engine application layer and combat decisions in the domain.
The resolver receives immutable data and performs no database writes. It must support any
number of sides from the outset.

| Input     | Required information                                                                               |
| --------- | -------------------------------------------------------------------------------------------------- |
| Encounter | Planet, simulation second, rules version and a stable server-controlled seed                       |
| Side      | Side identity and participating player IDs                                                         |
| Force     | Owner, side, unique source (fleet leg or garrison), mission, unit type and quantity per stack      |
| Context   | All active player bonuses and effective unit characteristics, plus cargo and origin for settlement |

The [round design](combat-rounds.md) defines the orbital volley, landing delay, legal targets,
random selection, simultaneous fire, damage, regeneration and up to 100 regular rounds.
The resolver returns either a victory with one winning side or a draw. Mutual destruction,
stalemate and the round limit explain a draw. Return round summaries, survivors and
losses **per source** and any recorded transfers. The engine settles mission outcomes
separately. The frontend displays those outcomes and can highlight achievements such
as eliminating all enemy ships without introducing additional battle results.

## Surface control and settlement

A planet has surface units, visiting orbits and a common stock. The combat report
splits each player's starting counts between surface and orbital forces, including
inbound ships. Only troops of the controlling side, on the ground or aboard,
and airborne troops fire in round 1. All other troops fire from round 2. Carrier destruction
does not kill its passengers.

The owner's side controls an owned planet, even without a garrison. On a neutral
planet compare existing surface and orbit records with at least one troop by
`stationedAt` and then document ID. Earliest wins. Units without a timestamp fight
but cannot establish prior presence. Without a dated troop presence nobody controls.
A new arrival cannot establish control this second. A local mission keeps
its presence. Merging keeps the earliest timestamp. Control affects firing time,
whereas a colony claim depends on surviving forces after battle.

1. Distribute casualties back to each source.
2. Fit each fleet separately. Drop excess cargo into stock and put excess troops and fighters on the surface. With no ships, drop everything and close the fleet.
3. Unload surviving transports up to the amount ordered.
4. Divide stock among eligible winning attacks by free cargo space, including on neutral planets. Cargo that still fits stays protected.
5. Deliver the [captured ships](#ship-capture).
6. Apply claims, returns and deployments. Merge each player's visiting fleets. At home land units and cargo. Finally process exploration snapshots and departures.

## Ship capture

A player with `FLEET_CAPTURE_BONUS` captures that percentage of the enemy ships that the same player destroyed.
The bonuses of the race and the heroes add up, to a maximum of 100%.

- The side of the player must **win the battle**, or **win the orbit**: it is the only one with ships or orbital
  defenses left, even if the battle is a draw because troops or ground defenses resist on the surface.
- Only normal ships (`isCapturable`). The ones of the special planets and the fighters of the
  [initial garrisons](game.md#initial-garrisons) too.
  Never heroes, organic ships, troops or defenses.
- It is calculated for each kind of ship and rounded down: with 20%, 9 destroyed frigates give 1.
- Each player captures from the ships that the same player destroyed. Allies do not share the bonus.
- The victim loses the same ships as without the capture, and the points do not change.

A captured ship is a normal ship of its new owner. It can be captured again. It uses fleet energy, but the capture
does not need free energy: a player over the limit cannot build ships, but can still capture more.
The interface marks the ships of another race, so a pirate ship captured by another pirate has no mark. The ships of
the special planets and of the initial garrisons have no race. A player sees the mark on the ones that none of their planets gives. Battle and
exploration reports do not mark them, because that would reveal which planets the other player has. The ships captured
in a battle are always listed in its report.

The mark is never shown for an independent garrison, in exploration or battle reports. It has no race to compare with.

### Delivery of the captured ships

The owner of the planet keeps all the captured ships on the surface. Any other player gets them this way:

1. Take the surviving fleets of the player in the battle. First the ones that return to another planet, then the ones
   that stay: deployments, conquests, fleets that complete their return, missions to the same planet and the orbit.
   Each group keeps the order of the battle.
2. The first fleet takes all the ships that are not fighters.
3. The fighters use the free hangars of all those fleets, in the same order. The captured carriers count too.
4. The fighters without a place stay on the surface, to not slow down any fleet. From there they can fly on their own
   with a new order.
5. Without any fleet left, the ships wait in orbit with the fighters that they can carry. The other fighters stay on
   the surface.

- The units that the fleets already had do not move between them, and allies never get the ships.
- The result of a colonization is not known yet, so its fleet counts as one that returns. If it succeeds, everything in
  it lands with the captured ships. Another attack of the same player in that second still returns with what it carries.

### Capture and loot

The ships are delivered **after the loot**, so they add no cargo space to it. For example, a planet has 100,000
resources, the surviving attackers have 5,000 of free space and the captured cargo ships could carry 50,000: the loot is
5,000. The captured carriers can take captured fighters, but they do not change the fit of the survivors, which is
already done. From the next mission on, the ships work as any other.

## Applying the result

- **Units.** Account for every initial unit once. Survivors plus losses must equal the
  initial count per source. The [captured ships](#ship-capture) are added apart: the destroyed
  ones are still losses. Update unit-derived perks once. A destroyed fleet closes without an
  empty return. Never redistribute casualties by player totals across different fleets.
- **Colonization.** Keep the requirement to carry a troop at departure. At settlement,
  test surface control for the **winning side** across the planet. Count surviving troops
  from its garrisons, reinforcements and arriving forces before departures. The claimant
  need not personally retain a troop. Ships alone cannot establish a colony. A draw
  grants no claim. The claimant still needs a surviving colonization force,
  personal exploration, a free planet and an available slot including race bonuses.
  Consider only eligible claimants in the winning side. Award at most one colony, even
  to allies. Other surviving claimants return. The new owner keeps the existing stock.
  Start production at claim time. A subsequent departure does not undo a successful claim.
- **Cargo.** Transfer the entire resource payload of a destroyed fleet to the battle
  planet exactly once. For a return, recalculate seats, berths and cargo space from
  surviving transports. Excess troops and embarked fighters stay in the sender's
  garrison. Originally autonomous fighters may fly independently. Unloaded resources
  enter planetary stock. If a return cannot fly, apply deployment rules locally and notify the sender.
- **Attack.** Apply [proportional loot](#attack-and-loot) after battle. No surface troops are required.
- **Conquest.** An expiry always triggers the battle, even if its side has no troops. Decide the
  [conquest](game.md#conquest) only from the survivors of that battle, before anyone leaves.
  Settle expiries first in the order in which their fleets were sent, then cancel interrupted conquests and finally start new ones.
- **Future missions.** Attack and theft must share a finite remaining balance.

## Departures after combat

A scheduled order reserves nothing. A unit that arrives or is already stationed at the
planet at second T remains present for the entire battle at T, even if ordered to leave at T.
Only after settlement can it depart. Apply orders in stable task order against the remaining
stock and garrison after each prior departure. The alliance shares combat, never inventories.

Only flights occupy fleet slots. A return keeps its slot until arrival. Landing or
parking makes it available to departures that same second. With every slot in use,
a stationed fleet cannot escape, split or start a one-second local mission. The
number of planets with stationed forces is unrestricted.

1. Match the requested units against the sender's surviving, available garrison by unit
   type and quantity. Include the orbit and surface after deployments and returns. Exclude units committed to
   automatic returns. Never take extra units, substitute types or borrow allied ships.
2. Recompute capacities from the actual departing ships and current bonuses. Load only
   authorized resources up to the requested amount, available balance and cargo limit.
   Load surviving troops up to seat capacity and embarked fighters up to available berths.
   Allocate seats in manifest order and berths to the slowest fighters first.
3. Keep unselected resources in their original stock or orbital hold. Fit the remaining
   orbit to its ships. Excess resources drop to stock and excess troops and fighters
   stay on the surface. Mobile fighters can launch independently from any surface.
4. Validate the reduced mission again, including fleet slots, mobility and mandatory units.
   Troops alone cannot fly. A colonization order without a departing troop cannot launch.
   If invalid, deduct nothing and explain the failure. Otherwise recompute speed and arrival
   from the final manifest. Atomically debit only what leaves and create the flight once.

Example: a deployment lands at 12:00:05 and joins a battle triggered by another player.
The sender also ordered two carriers, eight troops, four embarked fighters and 100 resources
to leave at 12:00:05. One carrier survives with five seats, two berths and 60 cargo space.
If all passengers and cargo survived, one carrier leaves with five troops, two fighters
and 60 resources. Three troops, two fighters and 40 resources stay. With no viable ship,
nothing leaves. This adjustment concerns post-battle orders. Ordinary invalid manifests
still fail validation. Automatic returns follow the same capacity rules.

## Destruction points

Use the existing `PointModel` and MongoDB `points` collection. `IPoint` already supports
the `Battle` type. Keep construction and research awards unchanged.

- The resolver records the attacking **player**, destroyed unit type, quantity and
  resource cost per unit at battle time. Side totals alone cannot identify who earned points.
  Count every enemy unit once (troops, ships, both defense types and heroes), including kills by a losing player. No points for
  friendly losses, damage alone, captures, retreats or uncontested victories.
- Scoring follows construction's one-to-one scale. Multiply destroyed quantity
  by unit resource cost. If B destroys two enemy ships worth 300 each and ally C destroys
  one worth 300, B earns 600 and C earns 300. Neither player receives the side total.
- Only the player whose hit destroys the unit earns its full value, even in defeat.
  If B deals 99 damage and C removes the last hit point of a ship worth 300, C earns
  all 300 points and B earns zero. Record the first transition to destroyed per unit.
  Later hits cannot score again. The seeded shuffle orders simultaneous hits
  reproducibly so retries always credit the same player.
- Aggregate by credited player and destroyed unit type per encounter. Store the attacker
  in `playerId`, the destroyed unit ID and name in `sourceId` and `sourceName`, the amount
  in `points`, the simulation timestamp in `second` and `Battle` in `type`. For `taskId`,
  use a stable representative finish task ID for the encounter (proposed first valid
  triggering arrival by ID). This works for stationary defenders with no incoming task.
- Save awards in the same transaction as casualties and the settled marker. A retry must
  not credit the same kill twice. Reconcile report totals with persisted awards and
  actual enemy losses. Keep the attribution details private to authorized recipients.

## Persistence and recovery

The [fleet lifecycle](architecture.md#fleet-lifecycle) links each arrival to its
current flight by fleet ID, task ID and scheduled time. If ten ships leave and six
survive, only six may land or return. The arrival task stores no units or cargo.

The engine groups all pending finishes for the second in one guarded transaction.
It freezes every encounter before settlement. The following is a future scaling design for splitting this transaction
if load requires it.

- Persist an arrival phase for the open second with a fixed input boundary and progress
  through preparation, resolution and settlement. Write one record per destination with
  a unique key for each planet and second. Store source IDs and versions, frozen inputs
  and the outcome. Mark each pass complete only when all its groups are complete.
- Keep valid finishes pending until settlement. On restart resume the open phase before
  admitting new commands, even when the previous worker stopped between planets.
  Reuse committed inputs and outcomes. Never reroll a battle on retry.
- Commit each planet in one lock-guarded transaction. Verify source versions and pending
  events, apply garrison and perk changes, stock and ownership, close inbound legs,
  schedule survivor returns, store points, create reports, finalize included tasks and mark the group
  settled together. A lost lock or write failure rolls back that planet. A repeated commit
  sees the settled key and does nothing. A conflicting live source stops settlement for
  investigation. A legitimate defeat is a processed arrival, not a task error.
- Keep expensive round calculation outside write transactions. Renew the lease during
  long work and verify it again before persisting results. Measure the largest supported
  encounter before choosing storage limits. Never split one battle into independent fights
  to fit a database limit.

Authorize combatants and observers only. Give each the full battle report. Alliance
membership alone grants no access. Keep the seed, private cargo and internal state out
of the report.
Log the encounter key, phase, participant counts, duration, retry count and outcome category.
Alert on stalled phases, version conflicts and failed conservation checks.

## Review and implementation sequence

1. **Decide the open rules.** Confirm exploration snapshot timing, ineligible colonizers,
   allied claim priority and fighter intent.
   Verify proportional loot against the remaining stock.
2. **Prepare fleet authority and scheduling.** Test stale events, legacy migration,
   catch-up, zero-duration flights and duplicate deliveries.
3. **Build grouping and recovery.** Use predetermined outcomes in tests only. Shuffle
   input order, split batches and interrupt each phase. Verify one encounter per key,
   two simultaneous planets with a shared last colony slot, and no duplicate rewards or reports.
4. **Specify and test rounds separately.** Cover three independent sides, allied fleets
   and garrisons, an immediate single-side victory, a draw, total destruction, allied
   surface control, victory without troops and loss of carriers. Verify kill credit
   for multiple attackers, passive defenders and settlement retries.
5. **Enable settlement and reports together.** Verify owner and stock conservation,
   returns to an occupied origin, passive defenders and peaceful deployments.
   Test probes at T and T ± 1, duplicate observers, mixed roles, uncontested collection,
   loss of garrison access, all-hidden manifests and detection expiry. Verify identical
   battle details with and without detection, including invisible casualties and bonuses
   lost during settlement. Keep production behavior unchanged until the full path is ready.

## Attack and loot

An outbound attack joins the encounter for its destination and second. An attack
return lands like a deployment and never triggers a new battle. See the
[player rules](game.md#attack).

```mermaid
flowchart TD
    A[Send attack fleet to an explored planet] --> B[Arrive at the planet]
    B --> C[Resolve battle even without defenders]
    C --> D{Any survivors in this fleet?}
    D -->|No| I[End mission]
    D -->|Yes| K{Did their side win?}
    K -->|Draw or defeat| G[Return to origin]
    K -->|Victory| L{Own or allied planet?}
    L -->|Yes| G
    L -->|No| E[Calculate free surviving capacity]
    E --> F[Share available loot proportionally]
    F --> G
    G --> J{Own planet at return?}
    J -->|Yes| M[Land units and unload cargo]
    J -->|No| N[Stay in orbit with cargo]
```

Use ownership and alliance membership at arrival, including owners with no garrison.
Only surviving attack fleets on the winning side can loot a hostile or neutral planet.
Use the units fitted for each return and their cargo bonuses. Deduct cargo already aboard. Include production through this second, also on neutral planets, dropped cargo and transport deliveries. Keep fractional stock on the planet.

```typescript
const loot = Math.min(availableResources, freeSurvivingCapacity)
```

Here, available resources are whole units and free capacity is the sum over
eligible returns. Allocate each fleet its rounded-down proportional share, then
give one unit to each of the largest fractional remainders until none remain.
Ascending finish task ID breaks ties. For 100 resources and capacities of 1000
and 2000, the shares are 33 and 67.

Debit the planet and settle the attack in one transaction. Local attackers stay on
site. Other attackers carry loot back to their origin, where it stays aboard unless
they own the planet. Each sender sees only their own loot in the inbox. The planet owner at arrival receives one report even without
a garrison. Only their inbox entry shows the total taken across all fleets, including
zero. Receiving the report adds no forces to the battle. The shared archive omits
loot and planetary balances.
