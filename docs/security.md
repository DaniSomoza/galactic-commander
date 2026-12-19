# Security

In a multiplayer game most of the security is **game logic**: who can do what, with which units
and resources, and what information each player can see. A bug that lets a player spend the
resources of another player, send more units than he has or see a hidden planet breaks the game
as much as a stolen password.

**Every feature must pass the checklist of this document** (design, implementation, tests and
pull request description). Agents: go through the checklist before you consider a task done, and
write in the pull request which items apply and how they are covered.

## Threat model

| Who                         | What they can do                                                                                                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anonymous user              | call any public endpoint, brute force logins, register many accounts                                                                                                                                 |
| Cheating player (logged in) | call the API directly with any payload (not only what the UI sends), repeat requests, send requests at the same time, use ids of other players, schedule tasks in the past/future, edit the frontend |
| Curious player              | read data of other players (planets, units, resources, reports, emails)                                                                                                                              |

What we protect:

- **Accounts**: credentials, sessions, emails.
- **Game state**: resources, units, fleets, researches, planets, perks/bonuses, points.
- **Fog of war**: information a player has not discovered (unexplored planets, resources and units
  of other players, invisible units, scheduled plans of other players).
- **Fairness**: timings (durations, schedules), limits (population, energy, fleet slots, planets).

## Principles

1. **The server is the only authority.** The frontend is a convenience: every rule is enforced by
   the backend. Never trust values computed by the client (costs, durations, amounts, ownership).
2. **The player comes from the session, never from the request.** The API gets the username from
   the JWT (`checkSessionToken`) and loads the player of that user in the requested universe. A
   request never contains a `playerId` to act as.
3. **Ownership is checked against the database.** Planets, units, fleets, messages, tasks: the
   resource must belong to the player of the session (`ownerId`, `PlayerUnits.player`,
   `fleet.playerId`, `message.playerId`, `task.data.playerId`).
4. **The engine re-validates everything when the task is executed** (see the validation rule in
   `AGENTS.md`): resources, units, limits and ownership at that second, using database data,
   never the copies stored in the task (`task.data.units` may be stale or forged).
5. **Least information.** Responses go through `clean*Fields` and only include what the player is
   allowed to see. Errors must not leak data of other players.
6. **Never let a value go negative or exceed a limit.** Amounts are positive integers, resources
   and units can not be spent twice, limits are checked including the units in fleets.
7. **Fail closed.** When something is missing or inconsistent, reject the action (`GameEngineError`
   / 4xx) instead of guessing.

## Feature checklist

Copy the relevant items into the pull request description.

### Authentication and authorization

- [ ] Every endpoint that reads or changes player data requires a valid JWT
      (`getJWTFromAuthHeader` + `checkSessionToken`). Only explicitly public data (e.g. the game
      info: universes and races) is served without session.
- [ ] The player is loaded from the session user (`findPlayerByUsername(username, universeId)`),
      never from an id of the request.
- [ ] Every id in the request (planet, unit, fleet, message, task...) is checked to belong to the
      player, or to be public. A wrong owner returns an error, not the data.

### Input validation (API)

- [ ] Joi schema for body/query: types, `.required()`, ranges, integers (`Joi.number().integer().min(1)`
      for amounts), max lengths, coordinates within the universe limits, ObjectIds validated
      (`Joi.string().hex().length(24)`). Unknown fields are rejected (Joi default).
- [ ] `executeTaskAt` validated with `checkExecuteTaskAt` (only future dates).
- [ ] No user input is used to build Mongo queries without validation (no operators like `$gt`
      coming from the request).

### Game state integrity (engine)

- [ ] The handler loads the player, planets and units from the database and checks ownership again.
- [ ] Amounts are positive integers; no duplicated units in the same request.
- [ ] Costs are computed in the engine (never taken from the request) and the resources are
      checked before being spent; resources/units can not become negative.
- [ ] Limits are checked: population, fleet energy, fleet slots, hero only once, planets allowed,
      cargo/troops capacity...
- [ ] Units that leave a planet are removed from it in the same operation that creates the fleet
      (they can not be used twice). Units only come back once (finished fleets are not processed
      again).
- [ ] The rules of the specific type (e.g. explore fleet = one probe, no resources) are validated
      in the engine too, not only in the API.
- [ ] If the task fails, nothing is changed (validate everything first, then apply the changes) and
      the player is informed (`errorDetails`, `onError` message).

### Fog of war and data exposure

- [ ] Responses only include data of the player or data the player has discovered (exploration).
- [ ] Planets of other players: no resources, no build queues, no units (only through reports).
- [ ] Invisible units are never sent to players without the detection bonus (not even hidden in
      the payload: the frontend is not a security boundary).
- [ ] Reports are snapshots for the player that generated them; other players can not read them.
- [ ] Error messages and `details` do not include data of other users (emails, ids, resources).

### Concurrency and timing

- [ ] Two identical requests at the same time (double click, scripts) can not spend the same
      resources/units twice: the engine processes the start tasks sequentially; keep the new
      handlers sequential when they spend shared resources.
- [ ] Scheduled tasks do not reserve anything: they are validated at execution time.
- [ ] Durations are computed by the engine; the client can not shorten them.

### Tests (mandatory negative tests)

Every feature includes tests that try to break it, for example:

- [ ] without session / with an invalid token → 401/4xx;
- [ ] acting on a planet/unit/fleet/message of **another player** → error and no changes;
- [ ] amounts `0`, negative, decimal, huge; duplicated units; unknown fields;
- [ ] more units/resources than available, limits exceeded → task `ERROR` and no changes;
- [ ] the response does not contain hidden data (other player resources, invisible units...).

## Rules by domain

| Domain                   | Must never be possible                                                                                                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts                 | log in as another user; activate another account without its code; read the email of another user; brute force logins without limits                                                                                                |
| Players                  | create a player for another user; have two players in the same universe; change race or perks through the API                                                                                                                       |
| Resources                | spend resources of a planet the player does not own; spend more than available; get resources from a forged task or a repeated request                                                                                              |
| Researches               | research something of another race; skip requirements; research two things at the same time; level up without paying                                                                                                                |
| Units                    | build on a planet of another player; exceed population/energy; build a second hero; build units without the required researches; build with negative amounts                                                                        |
| Fleets                   | send units of another player or from a planet without them; send defenses; exceed fleet slots or capacities; break the fleet type rules (explore = one probe, no resources); receive the units back twice; change a fleet in flight |
| Exploration / fog of war | see an unexplored planet; see the resources/units of another player planet outside a report; see invisible units without the detection bonus                                                                                        |
| Messages                 | read, mark or delete messages of another player                                                                                                                                                                                     |
| Tasks                    | read or cancel tasks of another player; create tasks for another player; schedule in the past                                                                                                                                       |

## Known security issues

Found while writing this document. Each one should be fixed in its own pull request; remove it
from the list when fixed.

| Severity | Issue                                                                                                                                                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | `GET /task?taskId=` (`taskController`) has **no authentication and no ownership check**: anyone can read any task, including the username and email of `NEW_PLAYER_TASK` tasks and the plans (fleets, researches) of other players. An invalid `taskId` throws an unhandled error (500) |
| High     | Engine concurrency (see `tech-debt.md`): a universe could be processed twice at the same time, which could apply the same task twice (double spending, duplicated units)                                                                                                                |
| High     | `auth-microservice/src/lib/jwt.ts` falls back to a default secret if `JWT_SECRET` is missing: anybody could forge tokens. It must fail on startup                                                                                                                                       |
| Medium   | No rate limiting on login and register (brute force, mass account creation)                                                                                                                                                                                                             |
| Medium   | No transactions: a failure in the middle of a handler can leave inconsistent data (e.g. units removed without a fleet)                                                                                                                                                                  |
| Low      | User enumeration: the login returns `user not found` (404) or `wrong credentials` (401) depending on whether the email exists                                                                                                                                                           |
| Low      | Some errors return data in `details` (e.g. the user in `user already activated`)                                                                                                                                                                                                        |
| Low      | Sessions last 7 days and can not be revoked (no refresh token / logout on the server)                                                                                                                                                                                                   |
| Low      | Password policy: only 5 characters minimum                                                                                                                                                                                                                                              |
