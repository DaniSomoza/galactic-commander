# Planetary battles

**Design proposal · no runtime changes.** Today each arrival can claim a planet immediately.
This proposal replaces that decision with three steps shared by all missions. Gather the
arrivals, resolve combat, then apply mission outcomes. The [current rules](game.md#colonization)
remain in effect until combat ships.

## One planet, one second, one battle at most

The key is the destination planet and **simulation second** within the universe. A batch,
a fleet, a mission type and a pair of players are all too narrow. Three unrelated players
fight in one encounter with three sides. A player with two fleets has one side and two
separate manifests. Allies share a side but retain ownership of their units and cargo.

### Example

At 12:00:05, A has a garrison on an unowned planet. B arrives to colonize with ships
and troops. C arrives to deploy. D arrives with a second colonization fleet.

| Situation                           | Participants and result                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Nobody is allied                    | A, B, C and D form four sides in one battle under the reinforcement proposal below.            |
| B and C are allies                  | Three sides fight. C can help B win. C's troops cannot satisfy B's colony requirement.         |
| B and C win, but B loses all troops | No colony. B's surviving mobile force returns. C's surviving deployment stays.                 |
| D wins with troops and a free slot  | D claims the planet. Only surviving units land or return.                                      |
| Only C arrives                      | Deployment alone starts no battle, even with A present.                                        |
| D arrives one second later          | Reevaluate from the committed state, including any new owner. Never reopen the earlier battle. |

Changing the order in which the engine reads the fleets must not change these results.
The examples assume the proposed policies below. Round mechanics remain open.

## Where the engine changes

Keep the existing universe lock, production pass, research and build phases. Replace the
individual settlement of `FINISH_FLEET_UNITS_TASK` inside `processSecond` with a coordinated
arrival phase. Fleet departures still follow it. A completed build available before arrivals
can fight. A departure later in the second must revalidate the surviving garrison.

1. **Close arrivals.** Collect every due fleet finish for this second before applying
   any mission. Validate the fleet identity, current event, owner, route, universe and
   arrival time. Exclude cancelled, duplicate and superseded events. Group the valid inbound
   legs by destination. An arrived fleet is committed to that group and unavailable for
   other orders. Keep its units out of the garrison until settlement.
2. **Prepare every planet.** Load all positive garrison quantities from `PlayerUnits`,
   including foreign players, troops and defenses. Add eligible inbound units once. Freeze
   sides, ownership, relevant player bonuses and the rules version before resolving any
   planet. Include players who submitted no command. Bring affected resource balances up
   to the simulation second once, including a passive owner's stock before any transfer.
3. **Resolve every encounter.** For each planet, check whether any arrival triggers combat
   and whether at least two opposing sides have eligible forces. Otherwise record an
   uncontested outcome with unchanged units. Resolve all battles from the frozen inputs
   before granting any mission success. A loss of a global bonus at one planet cannot
   change a simultaneous battle elsewhere.
4. **Settle missions.** Apply each planet's outcome in stable planet ID order. Within a
   planet use stable arrival event IDs for competing claims. Recheck mutable limits at
   settlement. If a player wins on two planets with one slot left, only the first eligible
   claim succeeds. Finish all settlements before processing fleet departures or advancing
   the simulation checkpoint.

### Closing the second across batches

`processUniverse` can revisit the same second during catch-up. Immediate commands can run
at the last checkpoint. `getFleetDuration` truncates to whole seconds and a child created
after its phase can currently run in a later batch at the same timestamp.

**Proposed scheduling rule requiring approval.** Every new outbound or return leg must
arrive at least one simulation second after departure. Use that time consistently in the
engine, stored fleet, finish event and UI estimate. Leave research and production timing
unchanged. Only the engine may create arrivals. Drain or migrate legacy zero-duration legs
before rollout. This makes the set of arrivals complete when the phase opens. A late
command can still depart immediately but cannot add a participant to a closed second.
An unexpected overdue finish for a settled key requires reconciliation, never a second
battle or a silent dismissal of a live fleet.

## Who fights

Separate **triggering combat** from **participating in combat**. The first column below
preserves the agreed trigger rules for existing missions. Participation and timing for
peaceful arrivals are proposals for review.

| Source                       | Can trigger? | If a battle occurs                     | After resolution                                            |
| ---------------------------- | ------------ | -------------------------------------- | ----------------------------------------------------------- |
| Stationed forces             | No           | Fight for their owner's side           | Survivors stay with that owner                              |
| Colonization                 | Yes          | Fight for the sender's side            | Evaluate the claim or return survivors                      |
| Deployment                   | No           | Reinforce the sender's side on arrival | Land survivors and remaining cargo                          |
| Returning leg of any mission | No           | Same as deployment                     | Land at the original origin regardless of its current owner |
| Outbound exploration         | No           | Observe only                           | Report after settlement and return the probe                |
| Future attack or conquest    | Proposed yes | Join the same encounter                | Apply mission-specific eligibility after combat             |
| Future collection or theft   | To decide    | Define explicitly per mission          | Allocate stock only after combat                            |

A return always takes precedence over its original mission type. No encounter starts
solely because rival garrisons coexist. An empty owner contributes no phantom forces.
A single eligible side can proceed without simulated rounds. For review, a colonization fleet
finding an already owned planet returns intact before combat. This prevents using
colonization as an attack on an owner. Other valid triggers still count. On an unowned
planet, resolve combat before checking the claimant's remaining slots. A player can win
and still have to return because the last slot is gone.

**Alliances.** Until alliances exist, every player is a distinct side. Later, resolve
membership from trusted game state at the opening of the arrival phase. Give allied players
one alliance side and each unaffiliated player a separate player side. Keep the mapping
fixed for every round and any replay. No friendly fire. Contributions, bonuses, losses,
reports and mission rights remain attributable to individual players. Alliance management
and diplomacy are outside this iteration.

## Combat boundary

Keep orchestration in the engine application layer and combat decisions in the domain.
The resolver receives immutable data and performs no database writes. It must support any
number of sides from the outset.

| Input     | Required information                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Encounter | Planet, simulation second, rules version and a reproducible seed if randomness is introduced            |
| Side      | Side identity and participating player IDs                                                              |
| Force     | Owner, side, unique source (fleet leg or garrison), mission, unit type and quantity per stack           |
| Context   | Effective bonuses and unit characteristics needed for this battle, plus cargo and origin for settlement |

Each round receives the surviving sides and stacks from the previous round. Its output
is the next state and an auditable account of changes. Define a finite stopping condition
before enabling combat. The resolver returns a winning side or a draw, surviving quantities
and losses **per source**, plus any recorded transfers. An uncontested planet is distinct
from a draw. Target selection, initiative, damage, specials, captures, bonus formulas and
round limits belong to a later design. No placeholder winner should reach live gameplay.

## Applying the result

- **Units.** Account for every initial unit once. Survivors plus losses must equal the
  initial count per source until transfers exist. A captured unit later needs a matching
  debit and credit. Update unit-derived perks once. A destroyed fleet closes without an
  empty return. Never redistribute casualties by player totals across different fleets.
- **Colonization.** Require an uncontested claim or membership in the winning side, at
  least one surviving troop aboard the claiming fleet, personal exploration, a free planet
  and an available slot. Count the principal and apply the race limit plus bonus. A draw
  grants no claim. If allied fleets qualify, only one can claim. Other surviving claimants
  return. The new owner keeps the existing stock. Start production at the claim time.
- **Cargo.** Track units and resources separately. Account for stock, landed cargo,
  returning cargo and any explicitly lost or transferred amount exactly once. Recheck
  cargo capacity, troop seats, fighter transport and speed after losses. The fate of
  excess cargo, stranded troops and immobile survivors must be decided before release.
- **Future missions.** A victory alone awards no resources or ownership. Collection and
  theft must share a finite remaining balance. Conquest must follow the
  [24-hour rules](roadmap.md#conquest-planned), including cancellation on total loss
  and at most one active claim. Later conquest arrivals treated as deployments inherit
  deployment trigger rules.

## Persistence and recovery

First address [fleet authority](tech-debt.md). A finish should identify the current
fleet leg and expected version. Read units and cargo from the fleet. If ten ships leave
and six survive, only six may land or return. A historical task payload is never a source
of replacements.

The current executor commits one task at a time. **Proposed exception** for grouped
arrivals, keeping ordinary tasks unchanged:

- Persist an arrival phase for the open second with a fixed input boundary and progress
  through preparation, resolution and settlement. Write one record per destination with
  a unique universe, planet and second key. Store source IDs and versions, frozen inputs
  and the outcome. Mark each pass complete only when all its groups are complete.
- Keep valid finishes pending until settlement. On restart resume the open phase before
  admitting new commands, even when the previous worker stopped between planets.
  Reuse committed inputs and outcomes. Never reroll a battle on retry.
- Commit each planet in one lock-guarded transaction. Verify source versions and pending
  events, apply garrison and perk changes, stock and ownership, close inbound legs,
  schedule survivor returns, create reports, finalize included tasks and mark the group
  settled together. A lost lock or write failure rolls back that planet. A repeated commit
  sees the settled key and does nothing. A conflicting live source stops settlement for
  investigation. A legitimate defeat is a processed arrival, not a task error.
- Keep expensive round calculation outside write transactions. Renew the lease during
  long work and verify it again before persisting results. Measure the largest supported
  encounter before choosing storage limits. Never split one battle into independent fights
  to fit a database limit.

Reports are private projections of the same outcome. Apply discovery and invisibility rules
for each recipient, including allies. Never send the raw battle snapshot to the client.
Log the encounter key, phase, participant counts, duration, retry count and outcome category.
Alert on stalled phases, version conflicts and failed conservation checks.

## Review and implementation sequence

1. **Decide the open rules.** Confirm peaceful reinforcements, exploration timing,
   ineligible colonizers, allied claim priority, the minimum travel time and survivor
   transport rules. Specify how simultaneous looting and claiming share stock before
   adding those missions.
2. **Prepare fleet authority and scheduling.** Test stale events, legacy migration,
   catch-up, zero-duration flights and duplicate deliveries.
3. **Build grouping and recovery.** Use predetermined outcomes in tests only. Shuffle
   input order, split batches and interrupt each phase. Verify one encounter per key,
   two simultaneous planets with a shared last slot, and no duplicate rewards or reports.
4. **Specify and test rounds separately.** Cover three independent sides, allied fleets
   and garrisons, a draw, total destruction, victory without troops and loss of carriers.
5. **Enable settlement and reports together.** Verify owner and stock conservation,
   returns to an occupied origin, passive defenders, fog of war and unchanged peaceful
   deployments. Keep production behavior unchanged until the full path is ready.
