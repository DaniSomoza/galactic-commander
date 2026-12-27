# 9. Task history of the player

Players and the owner need to know what happened to each order. During the alpha it is also the first
tool to investigate a problem: a player copies the identifier of a task and the owner finds it in the
database and in the engine logs.

Implemented together with this document. The rules for players are in [Logs](../game.md#logs).

## Decided

- The Logs section lists the finished tasks of the player from newest to oldest, by pages. It has filters by
  status, type and day, and the pending tasks can be consulted too.
- It looks like the list of fleets. Click a task to see its details in the same row, with the images
  of units, planets and researches.
- The status of the task and the result of the action are different things. A lost battle is a completed task.
- The history does not change when the fleets, planets or units change later.
- Arrival tasks still receive only `fleetId` as execution data.
- Each player sees only their own tasks.

## How it works

- `playerId`, `flight` and `result` of the task are only a record for the log. No handler reads them.
- `flight` is a copy of what departed, and `result` is what the task achieved: the outcome, the battle, the losses,
  the loot, the deposit, the refund or the level. The engine saves `result` together with the status, in the same
  transaction, so there is no result without its effects.
- A departure shows what left (`result.departed`). If it is not equal to the order, it shows both. Pending and failed departures
  show the order.
- `outcome` is about the mission and `fate` about the fleet: `DESTROYED` without survivors, or `LANDED` if all of them are on the surface
  without a ship. They are independent, because an ally can complete the mission of a destroyed fleet.
  `landed` are the survivors that did not fit in the fleet.
- The API returns only the name, type and hero mark of each unit. The name already contains the other two, so an order
  with a unit that the player has not discovered reveals nothing new.
- Reports are not copied. The task has the id of the report, and the inbox still decides who can read it.
  If the player deletes the message, the link disappears.
- Names and images of units and planets come from the current catalog. If a unit is
  renamed, the migration must update `flight` and `result` too.

## Limits

- Tasks processed before this feature have no `result`.
- The end of a conquest is not listed, because it belongs to several players. Its result is in the inbox.
- Tasks are never deleted. See the open decisions.

- `landed` is only about battles. A deployment without a battle can also leave units on the surface, and the log
  only says that it was deployed.
- `POST /fleet/*` checks the seats of the order with the real units. By trying amounts, a player could deduce how many troops a ship
  that they have not discovered can carry. It is a rule of the request, not of the log.

## Acceptance criteria

- [x] Finished tasks first, newest first, 20 per page. Pending tasks apart, next one first.
- [x] Filters by status, type and range of days, combined.
- [x] Creation, planned and execution dates; units, planets, cargo, deposit, cost, refund, loot, level.
- [x] Translated reason of a failure, in English and Spanish.
- [x] Links to battle and exploration reports. Copy button for the identifier.
- [x] A lost battle appears as completed, with its result.
- [x] A fleet with survivors is never shown as destroyed. Losses, landed units and fleet add up to what was sent.
- [x] A departure shows what left, and the order if it was different.
- [x] If the current page disappears after a refresh, the list goes to the last one and keeps the filters.
- [x] An unexplored planet shows only its coordinates. No data of other players.

## Tests

Engine: both legs of a flight, result of explorations, battles, loot, conquests and refunds, and data of
arrivals unchanged. API: pages, filters, privacy, foreign tasks, invalid queries and requests
without session. Frontend: list, details, reports, copy button, filters and errors.

## Open decisions

1. How long are the tasks kept? _Recommendation: keep all of them during the alpha, measure the size of
   the collection and decide with real data._
