# 1. Cancel researches and builds

The player can cancel the active research and the active build of each line, and recovers part of
the cost.

## Decided

- The refund loses a fixed 10% and then decreases with the time that has passed:

  `refund = floor(cost × 0.9 × remaining time / total time)`

| Moment, for a cost of 1,000 | Refund     |
| --------------------------- | ---------- |
| Just after starting         | 900        |
| Halfway                     | 450        |
| Almost finished             | Close to 0 |

## Today

- Costs are paid when the work starts. Queued items are not paid yet, and the queue can already be
  edited for free.
- An active build stores its cost and task. An active research stores its task, and the cost and
  duration are in the data of its finish task.
- Researches are always paid from the principal planet. Builds are paid from their planet.
- `taskRepository.cancelPendingTask` exists and is used by conquests.
- When a planet changes owner, `transferPlanet` cancels its builds and returns the **full** cost to
  the planet. That is not an order of the player, so this penalty does not apply to it.

## Proposal

- Two immediate task types, one for researches and one for builds. The API only creates them.
- The order includes the ID of the finish task that the player saw. Without it, a late order could
  cancel the next item of the queue instead.
- A pure function in `domain/` calculates the refund. The frontend uses it to show the amount
  before confirming.
- The refund goes to the planet that paid.
- Points and bonuses are only given when the work finishes, so there is nothing to revert.

## Edge cases

- **Finish and cancel in the same second.** Only one can win. See the open decisions.
- **Planet lost before the order runs.** The order is rejected. The builds were already cancelled.
- **Hero.** Cancelling it must allow building it again.
- **Population and energy.** They count the active build, so they are free again after cancelling.
- **Hiding resources.** A player can start a build before an attack and cancel it afterwards. The
  penalty makes it cost at least 10%.
- **Bonuses during the work.** They do not change the duration of active work, so the total time
  is the one calculated at the start.
- **Two identical orders.** The second one is rejected and does not refund again.

## Open decisions

1. Does the next item of the queue start after cancelling? _Recommendation: yes, as it does today
   when a queued item is rejected._
2. If the work finishes in the same second, which one wins? _Recommendation: the finish. The
   refund would be 0 anyway._
3. Can a cancellation be scheduled? _Recommendation: no. It refers to work that is active now._

## Tests

Refund at the start, halfway and at the end; rounding; repeated and stale orders; work of another
player; same second as the finish; queue afterwards; hero, population and energy; rollback.
