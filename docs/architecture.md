# Architecture

## Overview

```
 Browser (React SPA, packages/frontend)
    │  axios + JWT (Authorization: Bearer)
    ├──────────────► auth-microservice      users, activation email, login (JWT)
    └──────────────► game-api-microservice  reads game data, creates tasks
                              │
                              ▼
                         MongoDB  ◄──────── game-engine (loop every second)
                     (auth db, game db)       processes the pending tasks
```

- **auth-microservice** (Fastify): `POST /user` (register + activation email), `POST
/user/activate`, `POST /user/session` (login, returns a JWT), `GET /user`. Database `auth`.
- **game-api-microservice** (Fastify): game endpoints (`/game`, `/player`, `/research`, `/units`,
  `/galaxy`, `/planets`, `/fleet/explorePlanet`, `/fleet/deploy`, `/fleet/transport`, `/fleet/attack`, `/fleet/colonize`, `/fleet/incoming`, `/messages`, `/task`, see `src/routes/constants.ts`). It
  validates the JWT with the auth library and **creates tasks**; it must not change the game
  state. Read endpoints such as `GET /fleet/incoming` filter what the player may see on the
  server. Database `game`.
- **game-engine**: a Node process (`src/index.ts`) that runs `gameEngine()` every second. It also
  contains the shared game code: models, repositories, types, game formulas and migrations.
- **frontend**: React 18 + Vite + MUI SPA, served by nginx in the local Docker and by Caddy in production
  (`packages/frontend/nginx.conf` returns `index.html` for the SPA routes).

## The task system

A task (`domain/types/ITask.ts`, `infrastructure/mongodb/models/TaskModel.ts`) has a `type`, typed `data`, a `status`
(`PENDING`, `PROCESSED`, `ERROR`, `CANCELLED`), an optional `executeTaskAt` (null = as soon as
possible), a `history`, `errorCode` (a `GameErrorCode` of `domain/errors/GameEngineError.ts`)
and `errorDetails` (its message). Tasks created by `application/tasks/taskFactory.ts` also have a
`schemaVersion` (validated before dispatch), a `correlationId` shared by a whole chain and the
`parentTaskId` of the task that created them (legacy tasks may not have these fields).

Three fields are only for the task log: `playerId`; in arrivals, `flight`, a copy of the units,
planets and cargo of the leg; and `result`, what a processed task achieved (outcome, battle, losses, loot, refund,
level). In a departure `result.departed` is what `planFleet` allowed to leave, and `data` is still the order. In a battle,
`losses`, `landed` and `fate` come from the survivors before `fitFleet`: `isFinished` only says that the fleet does not exist any more, and its units can be alive on the surface. Handlers fill `result` with `addTaskResult` and it is saved with the status. No handler reads them. The fleet document changes later, so it cannot be used for the log.
The engine never reads these fields to process or authorize a task.

Each deployment runs one game with its own database. Each cycle acquires the engine lock (see
[Consistency](#consistency-locks-and-transactions)). Pure decisions and payload contracts live in `domain`.
`application` coordinates cycles, transactions and task chains. `infrastructure` provides
MongoDB persistence, structured logs and metrics. The API and frontend still share code
directly with the engine pending a separate package (see [technical debt](tech-debt.md)).

### Lifecycle

1. The API validates the request and creates a `START_*` (or `NEW_PLAYER_TASK`) task.
2. Every second (`application/engine/startEngineLoop.ts`: a cycle never starts before the previous one has
   finished), `application/engine/game-engine.ts` **takes the engine lock atomically** (see
   [Consistency](#consistency-locks-and-transactions)), takes its pending tasks
   (`executeTaskAt <= now` or null) and processes the earliest due second first. After each
   batch it looks up the next due second again. For example, a start at 10:00 that creates a
   finish at 10:02 must run that finish before a pending start at 10:05, even after downtime.
   The cutoff stays fixed for the cycle. After 100 batches, the next cycle resumes from the
   last completed batch. Tasks of the same type and second run in ascending `_id` order.
3. For each second, in this **fixed order**:

   - step 0: resource production of the planets of the players involved
   - step 1: `NEW_PLAYER_TASK`
   - steps 2 and 3: `FINISH_RESEARCH_TASK`, then `CANCEL_RESEARCH_TASK` and `START_RESEARCH_TASK`
   - steps 4 and 5: `FINISH_BUILD_UNITS_TASK`, then `CANCEL_BUILD_UNITS_TASK` and
     `START_BUILD_UNITS_TASK_TYPE`
   - step 6: `ALLIANCE_TASK`, then `STOP_EXPLORATION_TASK`
   - steps 7 and 8: `FINISH_FLEET_UNITS_TASK` together with `FINISH_CONQUEST_TASK`, then
     `RECALL_FLEET_TASK` and `START_FLEET_UNITS_TASK`, and last `CONTINUE_EXPLORATION_TASK`
   - step 9: `ABANDON_PLANET_TASK`

   Finish tasks run before start tasks of the same kind, so a queue can continue in the same
   second (a finished research starts the next one of the queue). The batch closes before production. An external command arriving later
   waits for a new batch with its own production pass, even within the same cycle. Only committed
   children linked to their parent and due this second can join a later phase directly. Immediate
   tasks run at the last completed simulation time, even during catch-up. Overdue commands are
   clamped to that checkpoint. The checkpoint never decreases.

4. The handler of the task type (`application/tasks/taskRegistry.ts`) validates the game state and
   applies the changes, usually creating the next task (`START_*` → `FINISH_*` with
   `executeTaskAt = second + duration`).
5. `taskExecutor` commits the handler changes and `PROCESSED` together. Only a
   `GameEngineError` represents a game rule rejection. The engine rolls back the handler,
   then commits `ERROR`, the game error message and any `onError` work (notification or queue
   continuation) together. Unexpected failures, including failed status writes and failed
   error handlers, stop the cycle. The next cycle reads the pending tasks
   again. Investigate repeated failures in the engine logs, as they can delay later tasks.
   A finish task must match the active research, build or flight by task ID.

### Fleet lifecycle

The API authenticates, checks the request and creates a start task. Deployment,
attack, colonization, conquest and transport use the same coordinates, unit selection,
integer `resources` and optional future `executeTaskAt`. Only `POST /fleet/transport`
takes `deposit`, an integer between zero and `resources`. Local routes are limited
to attack, transport and conquest. Exploration retains its single-probe contract.

At departure the engine checks personal exploration, ownership, slots and the
sender's combined surface and orbital inventory. `planFleet` allocates aboard units
first. A split creates a new flight, while a full departure reuses the orbit document.
Stock supplies only the owner. A partial unique index allows one active stationary
fleet per player and destination. Only flights have an active arrival task.
Every start checks the same flight limit inside its transaction, including full
orbital departures, splits and one-second local missions. `countActive` counts
unfinished, non-stationary documents for the player, including returns. Surface
units and orbits consume no slots. Reusing a document never bypasses this check.
The fleet context uses the same flight list for its timers and slot counter.

`Fleet` owns the route, player, mission, return flag, units, cargo, deposit and travel
times. For each leg, `scheduleFlight` writes the flight and its pending
`FINISH_FLEET_UNITS_TASK` together. The task data contains only `{ fleetId }`.
The engine accepts the arrival only while the fleet is in flight, its `taskId`
matches the pending task and its `arriveAt` matches `executeTaskAt`. A stale
reference fails with `INVALID_FLEET` before it can trigger combat or transfer units.
`GET /task` checks the referenced fleet's owner, even after
landing. Battle and exploration reports keep their own snapshots.

`POST /fleet/recall` takes the finish task of a flight. `recallFleet` cancels that task, finishes the
outbound fleet and schedules the return in one transaction. The return is marked with `isRecalled`,
because it comes from a planet that it never reached: `findFlightsOfOthers` hides it from the
players who watch that planet.

An automatic exploration has `isAutomatic` in its departure task and in its fleets. In the arrival
transaction, `processArrivals` saves a `CONTINUE_EXPLORATION_TASK` for each automatic return, due in
the same second. Only the engine creates it. It contains the origin, the probe and the planet of the
last trip, but not the next one.

`continueExploration` runs after every departure ordered by the player, whatever their IDs. That
includes the first trip of an automatic exploration, which is a normal `START_FLEET_UNITS_TASK`. It
chooses the next planet at that moment, so it knows the probes that have really left, and calls
`startFleet`, which has the validations of every departure. If it is rejected, `onError` tells the
player why the exploration stopped. Each continuation has its own transaction: a failure does not undo
the arrivals, and the pending task runs in the next cycle.

`settleArrival` always discovers the planet. `shouldCreateExplorationReport` decides if it also creates the
report, with the fleet and the planet of that moment. If not, the units, the orbit and the players of the
report are not read, no message is saved and the result of the task has no `explorationMessageId`.

`POST /fleet/explorePlanet/stop` takes the finish task of the flight and only clears `isAutomatic`.

At each second, finishes precede starts. In one transaction, `processArrivals`
loads the referenced fleets in bulk, validates pending tasks in ascending ID order
and groups valid arrivals by the fleet's destination. Each transaction attempt loads
flight owners in bulk, then reads orbits, garrisons and alliances across battle
destinations before resolving each planet separately. Colony claims and exploration
reports refresh mutable player state during settlement.

Before settlement, the engine freezes surface, orbit and arrival forces. [Surface control and settlement](battles.md#surface-control-and-settlement)
govern the first volley of troops and the transaction order. Apply losses,
`fitFleet`, transport deposits, proportional loot and mission outcomes in that
order. `station` lands at home or merges remotely. Local flights retain presence
and settle in one second. Colony claims absorb the winner's orbit. Other returns
create a linked finish at the original planet. Destroyed fleets close without a
return. The fleet transition and task status commit together. A rollback leaves
the previous flight and its pending task intact.

### Conquest lifecycle

`Planet.conquests` holds the active conquests as `{ playerId, startedAt, endsAt, taskId }`. The
task `FINISH_CONQUEST_TASK` only contains `{ planetId }` and expires at `endsAt`. It is valid
only while a conquest of the planet matches its ID and time. Otherwise it fails with
`INVALID_CONQUEST` without causing a battle. Cancelling a conquest also cancels its pending task.

Expiries belong to the arrival phase because they share its battle. `loadPlanetVisits` groups the
arrivals and expiries of a second by planet. After the battles and missions, `settleConquests`
reads once the units left on every planet with a conquest at stake, and the sides of their players. It then
settles expiries with the survivors of the battle (`battleSurvivors`). The units left on the planet only
decide which other conquests are interrupted or start. The number of reads does not
depend on the number of planets. Batches without conquests skip them.

Every active conquest is valid when the arrival phase starts, so an expiry always causes its battle.
Two other changes can invalidate a conquest, and both cancel it in their own transaction:

- A departure can leave a side without units. `startFleet` checks the origin when
  it has active conquests.
- A new member, a leave or a kick changes the sides. `processAlliance` checks the conquests of the previous and
  resulting members with the new composition (`cancelConquestsAfterAllianceChange`). It runs
  before the arrivals of its second. Creating or dissolving an alliance involves
  a single player, so no side changes.

Several expiries of a second settle in the order in which their fleets were sent (`parentTaskId`, the
arrival task), whatever their planet. Each one sees the planet slots left by the previous ones.
The rules are pure functions in `domain/conquest`. They receive the units
that count and return the reason to deny, interrupt or fail a conquest. `transferPlanet` changes
the owner after `releasePlanet` releases the previous one.

### Losing a planet

`releasePlanet` is shared by the conquest and by `ABANDON_PLANET_TASK`. It removes the owner and the
colony, cancels the active builds with their finish tasks, returns their cost to the planet and
moves the ships to orbit. On a special planet, `removePlanetHeroes` also removes its heroes from every
surface and fleet of the player and updates the perks. If a hero ship was in a flight, `refitFlights` adjusts
that fleet at once, or ends it and cancels its arrival. It also updates the perks of the units that the flight
loses. `removePlanetHeroes` returns the planets that the heroes left, and
`settleHeroDepartures` runs at the end, when the other planets of the second are saved: it lands what no longer
fits in an orbit and reviews the conquests. `abandonPlanet` also destroys the defenses and updates the perks.

The API sets `executeTaskAt` of the abandon task to the current second. Without a date it would run
at the last completed second, before a battle or a build that is already due.

### Handlers

| Task type                     | Handler                       | `onError`                                            |
| ----------------------------- | ----------------------------- | ---------------------------------------------------- |
| `NEW_PLAYER_TASK`             | `processCreateNewPlayerTask`  |                                                      |
| `UPDATE_RESEARCH_QUEUE`       | `updateResearchQueue`         |                                                      |
| `UPDATE_BUILD_UNITS_QUEUE`    | `updateBuildUnitsQueue`       |                                                      |
| `START_RESEARCH_TASK`         | `processStartResearchTask`    | first research of the queue that the rules accept    |
| `FINISH_RESEARCH_TASK`        | `processFinishResearchTask`   |                                                      |
| `START_BUILD_UNITS_TASK_TYPE` | `processStartBuildUnitsTask`  | first units of the build queue that the rules accept |
| `FINISH_BUILD_UNITS_TASK`     | `processFinishBuildUnitsTask` |                                                      |
| `CANCEL_RESEARCH_TASK`        | `cancelResearch`              |                                                      |
| `CANCEL_BUILD_UNITS_TASK`     | `cancelBuildUnits`            |                                                      |
| `ALLIANCE_TASK`               | `processAlliance`             |                                                      |
| `START_FLEET_UNITS_TASK`      | `processStartFleetTask`       | `FLEET_ERROR_MESSAGE` to the player                  |
| `FINISH_FLEET_UNITS_TASK`     | `processArrivals`             |                                                      |
| `FINISH_CONQUEST_TASK`        | `processArrivals`             |                                                      |
| `RECALL_FLEET_TASK`           | `recallFleet`                 |                                                      |
| `STOP_EXPLORATION_TASK`       | `stopExploration`             |                                                      |
| `CONTINUE_EXPLORATION_TASK`   | `continueExploration`         | `continueExplorationError`                           |
| `ABANDON_PLANET_TASK`         | `abandonPlanet`               |                                                      |

The cancel, recall and stop tasks contain the ID of the finish task that the player saw, so a late or
repeated order is rejected instead of affecting the next work of the queue or another flight. The
cost and duration of cancelled work come from that finish task.

An immediate order can run at an earlier second than the one in which the API received it. These
handlers compare the `createdAt` of the order, set by the server, with the due time of the work or
the arrival: if it was already due, the order is rejected and the finish task completes it. The
exception is `stopExploration`, which accepts it because the only effect is that the probe stays home.

Outside the arrival batch, each task sees the changes committed by earlier tasks.

### Alliance changes

`GET /alliance` resolves the session player and returns their own roster.
`POST /alliance` validates the command and queues a task for that same player.
The engine rechecks permissions, membership and invitation ownership inside
the task transaction. The Alliance collection has unique indexes on membership
and name. Only membership at the arrival phase determines
combat sides. Invitations use the task execution second and expire exactly 24 simulated hours later. The inbox uses the last processed game time.
The points index covers member lookup and score aggregation by playerId and points.

### Queue conflicts and calculated times

The API submits an immediate queue task and returns `{ task }`. The engine validates the
player, ownership and catalogue again. It applies edits before finishes of the same kind.
An active slot keeps its current work. An idle slot saves the waiting list and its first
start together in the engine transaction. A pending queue start reserves its slot across
edits and restarts. An exact replay of that start plus its waiting list is ignored.
Other edits replace the waiting list. A build slot belongs to one planet and unit category.

The client waits for the edit task and reloads the player. The player endpoint checks for
pending queue edits and queued starts before reading player state. While `pendingQueueWork`
is true the client refreshes once per second, including after a page reload. Active work,
timers and waiting lists still come from the player and the owned planet.

A queued start carries `fromQueue: true` and its parent task ID. Earlier engine continuations
can be identified by their parent task ID. A direct player order has neither marker.

If another order occupies the slot first, the losing queued start commits its error and
restores the item to the front of the same queue in one transaction. Builds keep their
original amount, planet and unit category. The active operation's finish resumes the queue.
Direct orders that encounter a busy slot are rejected without changing the queue. See
[late retries and stale edits](tech-debt.md) for limitations.

#### Consecutive rejections

When a start is rejected, `onError` checks the next items of the queue in memory
(`findNextStart`, with `planResearch` or `planBuild`) until one can start or the queue ends. The
player, the planet and the inventory are read once, because a rejection does not change them. One
transaction saves the queue, an `ERROR` task for each rejected item and the pending start of the
valid one, which is a normal task and validates everything again. This needs far fewer queries and
transactions, but the documents written, the memory and the logs still depend on the number of
rejections.

A transaction rejects at most `MAX_QUEUE_REJECTIONS_PER_BATCH` items of the queue, besides the task
itself. After them, the next item is a pending start without checking and the rest stays in the queue.
The next batch continues from it, in the same simulation second. Each block is committed alone, so
after a failure only the last one is repeated. The queues have no limit of length.

The rejected items never were pending, but their records are the same as before: data, error,
`fromQueue`, `correlationId` and a parent, which is the previous attempt. Their metrics and logs
are written after the commit. The duration of the first task includes the whole block, so the metrics
count the other rejections without time or handler attempts. Their logs have the time of their own
check and `attempts: 0`.

Before, the rest of the second ran between two attempts, and it could change the result of the next
one. `canCheckQueue` keeps that order. If the batch has other work of the same player (another queue,
a cancellation, a departure) or any arrival, `onError` takes only one item and the others wait for the
next batch. An arrival delays them one batch. Two queues of the same player that fail in the same
second still advance one item per batch, because they can compete for the same resources, energy or
population.

Before scheduling a finish, the engine checks the calculated duration and timestamp.
Non-finite or negative durations and unsafe timestamps are domain errors. Fractional build
times are rounded down to the simulation second and same-second completions are allowed.
A fleet needs a finite positive speed. Invalid departures leave units on the planet.
Unexpected factory errors still abort the transaction so a broken child cannot consume its parent.

### Consistency: locks and transactions

- **One engine cycle at a time.** At startup, `engineRepository.initialize` upserts the
  singleton document in `engine` with the fixed ID `engine`. Only the first insert sets the
  clock to the current second. Restarts preserve the checkpoint and any active lease.
  `engineRepository.acquireProcessingLock` claims a free or expired lock
  with an atomic `findOneAndUpdate` (`processingLockId`,
  `processingLockExpiresAt`). A slow cycle or a second engine replica skips the cycle if the lock is held.
  Each task, error handler and resource production transaction first writes the engine document
  conditionally on the lock ID and expiry. This prevents a stale worker from committing after
  takeover. The engine also renews the lock at each completed second and releases it at the
  end. A crashed worker's lock expires after 60 seconds.
- **Production** runs before handlers in one lock-guarded transaction for all players
  named in the batch. Read their bonuses and colony IDs, then load only colonies
  with clocks earlier than the simulation second. Check ownership before computing
  production and in the bulk write. A retry rereads the clocks, so a colony cannot
  earn twice or move backwards. A failure rolls back the whole production pass.
  Arrival tasks only contain fleet IDs. Their transaction advances valid flight
  owners and the owners of attacked or expiring planets together before settlement. Casualty-related
  perk changes still advance the affected player before changing their bonus.
  Neutral planets produce too, but nothing updates them while nobody disputes them. The same arrival
  transaction advances the ones with a battle, a colonization or an expiring conquest, once per planet and
  with the planet that it has already read (`produceForNeutralPlanets`). An exploration report calculates the
  production without saving it. Deposits only add to the stock and do not change the clock, so the pending
  production is not lost.
- Construction and research share a read-only snapshot of race definitions, units
  and research requirements for one batch. These definitions come from the seed
  scripts. Each handler still reads mutable state, including perks, inventory,
  colony ownership and research progress, inside its own transaction.
- **One transaction per task or arrival batch**
  (`infrastructure/mongodb/runInTransaction.ts`). The handler changes and the
  task status are committed together or not at all: a failure never leaves units removed without
  a fleet, and a task is never processed twice (the status is only updated if the task is still
  `PENDING`, `taskRepository.updatePendingTaskStatus`).
- Transactions require MongoDB as a **replica set** (docker-compose runs a single node replica
  set, the tests use `MongoMemoryReplSet`, MongoDB Atlas clusters are replica sets).
- Mongoose `transactionAsyncLocalStorage` passes the session to every query and save of the
  handler automatically: the repositories do not receive a session.
- In transactional repositories, set `ordered: true` on populate paths when loading multiple
  paths or models. A single awaited query can otherwise start concurrent reads on the same
  session. Apply the rule independently to nested groups. One path with one fixed model
  already issues a single read. See the driver concurrency test in `fleetArrival.test.ts`.
- Rules for handlers: queries and saves are **sequential** (no `Promise.all` inside a
  transaction); never write and then throw (the writes are rolled back: use `onError` for the
  side effects of a failed task); a transaction can be retried (write conflicts), so the handler
  must read everything it needs from the database.

### Validation responsibilities

| Layer  | Validates                                                                                                                       | Example error                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| API    | request shape (Joi), existence of player/planets/units, fixed rules, `executeTaskAt` in the future, planet ownership for builds | 400 `invalid schedule`, 404 `invalid unit` |
| Engine | game state at execution time: resources, units in the planet, fleet slots, active builds, requirements, population/energy       | task `ERROR` `invalid units in the planet` |

The engine **always re-validates** everything: the task data can be stale (e.g. units copied in
the task) and must be checked against the database.

## Data model (MongoDB, Mongoose)

| Model              | Collection         | Notes                                                                                                    |
| ------------------ | ------------------ | -------------------------------------------------------------------------------------------------------- |
| `EngineState`      | engine             | `lastProcessedTime`, `processingLockId`, `processingLockExpiresAt`                                       |
| `Planet`           | planets            | coordinates, owner, resources, build lines (`unitBuild`), `exploredBy`, active `conquests`               |
| `Player`           | players            | unique `user.username`, race (ref), planets (refs), perks, researches (+ active, queue)                  |
| `Race`             | races              | game content (refs to researches and units)                                                              |
| `Research`         | researches         | game content                                                                                             |
| `Unit`             | units              | game content                                                                                             |
| `PlayerUnits`      | playerunits        | surface units per player and planet, with `stationedAt`                                                  |
| `Fleet`            | fleets             | flight or orbit, cargo, `isStationed`, `stationedAt`, return and finish flags                            |
| `Task`             | tasks              | `data` is `Mixed` (typed by `TaskData<Type>`)                                                            |
| `Message`          | messages           | player inbox; `data` is `Mixed` (typed by `MessageData<Type>`)                                           |
| `Point`            | points             | points earned by researches and units                                                                    |
| `EngineHour`       | engine_hours       | statistics of the engine for each real hour with work: counters, maximums, histogram and slowest seconds |
| `EngineOpenSecond` | engine_open_second | the simulation second that the engine has not completed yet                                              |
| `EngineFailure`    | engine_failures    | tasks with unexpected exceptions, with their attempts                                                    |
| `User`             | users (auth db)    | auth microservice                                                                                        |

- Indexes are declared in the schemas (`Schema.index`) and created by Mongoose when the services
  start (Task, Fleet, PlayerUnits, Planet, Player, Message).
- Connection (`infrastructure/mongodb/Database.ts` in the engine, `configuration/Database.ts` in
  the API and the auth service): `MONGO_URI` (e.g. MongoDB Atlas) or
  the docker-compose MongoDB (`MONGO_USERNAME`, `MONGO_PASSWORD`, `MONGO_PORT`). In production each
  service has its own `MONGO_URI`, with a user that only reads and writes its database. The services
  exit if the database is not available.
- Game content (races, researches, units, planets) is created by the migrations in
  `game-engine/src/migrations` (migrate-mongo). In local they run when the engine container starts, and in
  production they are a [step of the release](deployment.md#how-it-works).
  `placeSpecialPlanets` turns random planets into the special ones when the planets are created, and
  `linkSpecialPlanetUnits` sets their `Planet.units` once the units exist.
  The initial garrisons are created with the units. Their `PlayerUnits.player` is `null`.
- The repositories populate the references (`.populate`) and return Mongoose documents. The API
  converts them with the `clean*Fields` utils before sending them.
- Reports are **snapshots**: an exploration report stores the planet data at that moment (plain
  objects), not references.

## Packages and imports

- `game-api-microservice` imports `game-engine/dist/...` (compiled) and `auth-microservice/dist/...`
  (errors, JWT, validation): build those packages first.
- `frontend` imports TypeScript sources directly: types from `game-api-microservice/src/types` and
  pure functions/constants from `game-engine/src` (e.g. `computedBonus`, `getFleetDuration`,
  `isPlanetCoordinates`, the fleet error constants). These imports must stay free of Node/Mongoose
  code.
- API response types live in `game-api-microservice/src/types` and are shared with the frontend.

## API conventions

- `routes/*Routes.ts` → `controllers/*Controller.ts` (Joi validation, JWT with
  `getJWTFromAuthHeader` + `checkSessionToken`, `handleErrorResponse`) → `services/*Service.ts`
  (business validation, task creation) → game-engine repositories.
- Responses: `{ task }` for created tasks (201), `{ player }`, `{ planets }`...
- Players only see what they are allowed to see: `cleanPlanetFields` hides unexplored planets and
  the resources/build queues of planets of other players. The active conquests of an explored planet
  include the conqueror, their alliance and the end time (`findConquests`).
- `GET /planets?tab=&page=` returns `{ planets, total, pages }`. The query always filters by the
  `exploredBy` of the session player (indexed), so the total does not reveal unexplored planets.
- `GET /messages/unread` returns `{ unreadMessages }`, the only periodic request for messages outside the inbox. It needs two
  small queries: the id of the session player (`findPlayerId`, without its race, units or planets) and an indexed count.
- `GET /messages?page=` returns `{ messages, unreadMessages, total, pages, page }`: 20 messages, newest first.
  MongoDB does the pagination with the `playerId, createdAt, _id` index. The counter and the total are of the whole inbox.
- `GET /messages/:id` returns `{ message }`. The task log uses it to open an exploration report of any page of the inbox.
- `POST /messages/read` (`{ messageIds }`, or `{ all: true }` for the whole inbox) and `POST /messages/delete`
  (`{ messageIds }`) only return `{ unreadMessages }`.
- `GET /ranking?page=` returns `{ players, position, ownPage, total, pages }`, the [ranking](alpha/12-ranking.md). All the
  requests share the same ranking for a minute, and only check that the player exists.
- `GET /server-status` returns `{ status }`, the [server status](alpha/11-engine-status.md). Every player
  sees the same totals, without names, planets or data of the tasks.
- `GET /tasks?status=&category=&from=&to=&page=` returns `{ tasks, total, pages }`, the task log. The query
  always filters by the `playerId` of the session player (indexed). `getTaskLogDetails` picks what
  each type of task can show and `cleanTaskLogFields` never returns the raw `data` or internal ids.
  Units only have name, type and hero mark. An order can name a unit that the player has not discovered, so `cleanTaskFields` only returns its name.
  The id of a battle or exploration report is only sent while its message is in the inbox of the player.

## Frontend

- `src/pages/game/*Page.tsx`: one page per section, rendered inside `GamePage` (layout + providers).
- `src/store/*Context.tsx`: React contexts (`PlayerContext`, `FleetContext`, `MessagesContext`,
  `ResearchContext`, `buildUnitsContext`, `TranslationContext`...). The player is reloaded with
  `loadPlayer()` after actions and when tasks finish (`waitTaskToStart`, `waitTaskToFinish`
  poll the task endpoint).
- `MessagesContext` only has the unread messages counter. `GameMessagesPage` has the open page of the inbox. Both use
  `useVisiblePolling`, which never has two requests at the same time:

  | Situation                    | Requests                              |
  | ---------------------------- | ------------------------------------- |
  | Connected, outside the inbox | unread counter every 30 seconds       |
  | Inside the inbox             | current page every 30 seconds         |
  | Change of page in the inbox  | the selected page, and then as before |
  | Hidden browser tab           | none                                  |
  | The tab is visible again     | an update at once, and then as before |
  | Session closed               | none                                  |

- `src/endpoints/`: axios calls (`Api.ts` singleton with the session token).
- `src/components/`: reusable components (cards, dialogs, labels...).
- Translations: `src/translations/{english,spanish}.json` and `useTranslations().translate(key,
...args)` (`{0}`, `{1}` placeholders).
- Game images: `public/` and `src/utils/getImage.ts` (name → image path, placeholder fallback).

## Production

One server with Docker Compose and five containers. Only `web` is public. See the
[deployment guide](deployment.md).

- **web**: Caddy serves the frontend and removes `/api/auth` and `/api/game` before sending each request to its
  service. The frontend uses relative paths, so there is one origin.
- **auth-microservice, game-api-microservice, game-engine**: the same image with a different command.
- **mongo**: a replica set with one member.

Health of the services, which Docker checks:

- `GET /health` in the two APIs answers `200` if the database accepts commands, and `503` if not. It has no session
  or data, and Caddy does not expose it.
- `game-engine/dist/healthcheck.js` reads the state of the engine: its clock is less than 10 seconds old, or it holds
  a valid lock because it is processing. It does not need pending tasks. A task that always fails makes it unhealthy.
- With the argument `ready`, the same command only accepts a clock that is at most 5 seconds behind. A lock is not enough. A
  [release](deployment.md#update) waits for it before starting the APIs, so nobody plays while the engine recovers the time that it was
  stopped.

With `SIGTERM`, the APIs finish their requests and the emails that they are sending, and the engine finishes its current cycle.

## Diagnosing engine incidents

Start with the [server status](alpha/11-engine-status.md) page of the game: it shows the lag, the tasks that block the
engine and the slowest seconds, also from before a restart. The logs have the details.

Pino writes JSON to stdout. Set `ENGINE_LOG_LEVEL=debug` to include idle and skipped cycles.
Trace a command across starts, finishes and queue continuations by its `correlationId`.
Older roots use their task ID. A child points to its immediate predecessor via `parentTaskId`.

```sh
docker compose logs --no-log-prefix game-engine | jq -R 'fromjson? | select(.correlationId == "REPLACE_ME")'
docker compose logs --no-log-prefix game-engine | jq -R 'fromjson? | select(.event == "engine_metrics")'
```

- `task_processed` and `task_rejected` follow commit. Group rejections by `errorCode`.
  Malformed or unsupported tasks become `ERROR` without invoking either handler.
- For `task_failed`, inspect `stage`, driver code, task ID and database status before intervening.
  `attempts` counts handler invocations within this execution, including transaction retries. Arrivals share one
  transaction, so all the tasks of a batch have the same `attempts`: do not add them. The server status counts each
  repeated transaction once.
  For `stage: arrival_batch`, each entry identifies an affected task. The underlying
  failure may be shared. Check the cycle ID and simulation second together. A failed
  attempt leaves uncommitted arrivals pending for the next cycle.
  `task_skipped` indicates a failed pending-status precondition. Never replay blindly.
- Look for repeated failures for one ID, `production_failed`, `cycle_failed`, lock failures or
  sustained `catch_up_limit`. Inspect cycle logs by `cycleId` and compare simulation seconds.
- Each process emits `engine_metrics` every minute and at shutdown. Sum outcome counts across
  replicas. Divide totalTaskMs by all task outcomes for mean execution time. maxLagMs measures
  wall time minus simulated time at execution, including catch-up. It does not measure queue
  depth. Check for missing heartbeats and cycles with no progress. Counters reset on restart.
- Keep payloads, credentials and raw database errors out of logs. Use task and correlation
  IDs for traces only, never as metric labels.
