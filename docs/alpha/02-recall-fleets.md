# 2. Recall fleets

The player can interrupt an outbound flight. The fleet turns around and goes back to its origin.

## Decided

- Only outbound flights can be recalled. A return can never be interrupted.
- The times must be calculated properly.

## Today

- An outbound flight and its return are two different `Fleet` documents. The arrival finishes the
  first one and creates the second one with `scheduleFlight`.
- A fleet is only valid for its current finish task (`taskId` and `arriveAt`), so an old arrival
  cannot be applied twice.
- A return lands at home. If the planet is no longer owned, it stays in orbit there.
- A flight uses a fleet slot until it ends, including the return.

## Proposal

- A new immediate task with the ID of the fleet. The engine checks the owner, that the fleet is
  travelling, outbound and not local, and that it has not arrived.
- **The return lasts as long as the time already travelled**, with a minimum of one second. For example, a
  fleet that leaves at 10:00 for a 60-minute trip and is recalled at 10:20 is home at 10:40.
- The engine cancels the pending arrival, finishes the outbound fleet and schedules the return with
  the same units and cargo, in one transaction.
- The mission never happens: no exploration, deposit, attack, colonization or conquest.

## Edge cases

- **Recall and arrival in the same second.** Only one can win. See the open decisions.
- **Local missions** last one second and never leave the planet, so they cannot be recalled.
- **Origin lost during the flight.** The current rule of returns applies: the fleet stays in orbit.
- **Origin was an orbit on a foreign planet.** The fleet goes back to that orbit.
- **Origin conquest already cancelled.** If the departure left a conquest without units, recalling
  does not recover it.
- **Speed bonuses that change during the flight** do not affect it, as today.
- **Incoming fleets.** The target must stop seeing the fleet. No message reveals the recall.
- **Labels.** The return comes from a planet that was never reached, so the interface must not say
  that the mission was completed.
- **Units lost during the flight** (see [special planets](05-special-planets.md)). The return takes
  the units that remain.

## Open decisions

1. If the fleet arrives in the same second, which one wins? _Recommendation: the arrival. The
   target may already be fighting it._
2. Can a recall be scheduled, for example to feint an attack? _Recommendation: not in the alpha._
3. Should the player also be able to cancel a scheduled fleet that has not departed?
   It is a different case, listed as a [candidate](../alpha.md#candidates-found-in-the-review).

## Tests

Times at the start, halfway and one second before arriving; each mission type; return, local,
stationed and foreign fleets rejected; repeated recall; same second as the arrival; lost origin;
slot used until the end; incoming view of the target; rollback.
