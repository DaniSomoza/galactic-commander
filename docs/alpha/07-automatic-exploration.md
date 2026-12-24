# 7. Automatic exploration

Exploring takes many clicks per planet. With this mission, when the probe comes back it leaves
again for the next planet without the player doing anything.

## Decided

- Each trip works exactly like a normal exploration.
- When the probe returns, the next one leaves if the conditions are met: there is a probe
  available, a free fleet slot, etc.
- **Next planet**: starting from the chosen one, in the order of the coordinates (`1:1:1:1`,
  `1:1:1:2`...), skipping those already explored by the player.
- If the conditions are not met, the automatic exploration stops and the player gets a message with the reason.
- It can be interrupted, so it needs [recall fleets](../game.md#recalling-a-fleet) first.

## Today

- An exploration sends exactly one probe and the planet is explored when it arrives.
- Returns are processed before departures in the same second, so the next trip can leave in the
  second in which the probe lands, with the slot already free.
- A rejected departure already sends a message to the player with the reason.
- A new player has one fleet slot. An automatic exploration would use it all the time. The computing
  research gives one more per level.
- With the current probe, a planet of the same system is 7–27 seconds away and the farthest one
  is about 13 minutes away.

## Proposal

- Mark the departure task and the fleet as automatic instead of creating another fleet type, so all
  the exploration rules stay the same.
- When the return lands, create the next departure in the same second. Its normal validation decides
  whether it can leave, and a rejection already stops it and notifies the player.
- Choose the next planet at that moment. Skip the planets to which the player already has a probe on
  its way, so two automatic explorations do not repeat work.
- Recalling the fleet also turns off the automatic mode.

## Edge cases

- **Everything explored.** It ends with a message.
- **Several at once.** Each one uses its own probe and slot.
- **The player explores the next planet by hand.** It is skipped.
- **Origin lost or abandoned.** The probe stays in orbit there. See the open decisions.
- **Changing galaxy.** The order of the coordinates does not consider distance, so trips
  become much longer when it moves to another galaxy.
- **Inbox.** Each trip creates a report. A complete exploration creates up to 2,879.
- **Engine stopped.** When it starts again, it processes the pending trips in order, as with other tasks.

## Open decisions

1. At the last planet (`3:8:10:12`), does it continue from `1:1:1:1`? _Recommendation: yes, until
   nothing is left to explore._
2. A return cannot be interrupted. Can the player turn off the automatic mode during it, letting the
   probe land? _Recommendation: yes. Otherwise they must wait for the next departure._
3. If the origin is lost, does it stop or continue from the orbit? _Recommendation: it stops._
4. Does it continue with another type of probe if the first one is not available? _Recommendation: no._
5. Do all the reports go to the inbox? _Recommendation: yes for the alpha, and check how it feels._

## Tests

Several trips in a row; order and skipped planets; no slot, no probe and nothing left; two at the
same time; recall; lost origin; same second as other orders; one report per trip; the target never
reveals whether it is special before arriving.
