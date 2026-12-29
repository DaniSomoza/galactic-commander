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
   the JWT (`checkSessionToken`) and loads the player of that user. A
   request never contains a `playerId` to act as.
3. **Ownership is checked against the database.** Planets, units, fleets, messages, tasks: the
   resource must belong to the player of the session (`ownerId`, `PlayerUnits.player`,
   `fleet.playerId`, `message.playerId`, `task.data.playerId`). For an arrival task,
   check the referenced fleet's owner, even after landing.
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
      info: races) is served without session.
- [ ] The player is loaded from the session user (`findPlayerByUsername(username)`, or `findPlayerId(username)` if only the id is needed),
      never from an id of the request.
- [ ] Public endpoints that can be abused (login, register, activation...) have a rate limit
      (`config.rateLimit` in the route, see `auth-microservice/src/configuration/rateLimit.ts`).
- [ ] Every id in the request (planet, unit, fleet, message, task...) is checked to belong to the
      player, or to be public. A wrong owner returns an error, not the data.

### Input validation (API)

- [ ] Joi schema for body/query: types, `.required()`, ranges, integers (`Joi.number().integer().min(1)`
      for amounts), max lengths, coordinates limits, ObjectIds validated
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
- [ ] Validate before applying effects. Record rule rejections in `errorDetails` and
      send notifications where supported. Track [rejected arrivals](tech-debt.md)
      that leave a flight without a pending task.

### Fog of war and data exposure

For the planned [incoming fleet view](battles.md#incoming-fleets-and-visibility), check
destination ownership or stationed units on every read. Only expose the filtered inbound
manifest. This grants no access to the planet inventory or the sender's private orders.
For [battle reports](battles.md#battle-observers), authorize each combatant and observer
through their own inbox reference. Deleting it must revoke access even when another
recipient retains the shared snapshot. Both roles see every unit, quantity and active player
bonus at battle time regardless of detection. Check that outsiders cannot access reports
by guessing IDs and that exploration and transit filters still hide invisible quantities.

- [ ] Responses only include data of the player or data the player has discovered (exploration).
- [ ] Planets of other players: no resources, no build queues, no units (only through reports).
- [ ] In exploration and transit, invisible unit details are never sent to players without the detection bonus (not even hidden in
      the payload: the frontend is not a security boundary).
- [ ] Reports are snapshots for the player that generated them; other players can not read them.
- [ ] Error messages and `details` do not include data of other users (emails, ids, resources).

### Concurrency and timing

- [ ] Duplicate requests cannot spend units or resources twice. Hold the engine
      lock and commit each task with its effects. All fleet arrivals for one second
      share a transaction. Check the active flight, task ID and arrival time before
      including a fleet. A stale arrival cannot trigger combat or change the fleet.
- [ ] Unexpected failures abort the batch. Log affected arrivals without payloads,
      propagate the error and retry pending work before advancing simulation time.
- [ ] A failure in the middle of a handler leaves no partial changes (transaction): there is a
      test that forces an error after the first write.
- [ ] Scheduled tasks do not reserve anything: they are validated at execution time.
- [ ] Durations are computed by the engine; the client can not shorten them.

### Tests (mandatory negative tests)

Every feature includes tests that try to break it, for example:

- [ ] without session / with an invalid token → 401/4xx;
- [ ] acting on a planet/unit/fleet/message of **another player** → error and no changes;
- [ ] amounts `0`, negative, decimal, huge; duplicated units; unknown fields;
- [ ] more units/resources than available, limits exceeded → task `ERROR` and no changes;
- [ ] the response does not contain hidden data (private balances, masked exploration units...).

## Rules by domain

| Domain                   | Must never be possible                                                                                                                                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts                 | log in as another user; activate another account without its code; read the email of another user; brute force logins without limits                                                                                                                                                                                   |
| Players                  | create a player for another user; have two players for the same account; change race or perks through the API                                                                                                                                                                                                          |
| Resources                | spend resources of a planet the player does not own; spend more than available; get resources from a forged task or a repeated request                                                                                                                                                                                 |
| Researches               | research something of another race; skip requirements; research two things at the same time; level up without paying                                                                                                                                                                                                   |
| Units                    | build on a planet of another player; exceed population/energy; build a second hero; build the units of a special planet without owning it, or on another planet; keep its hero after losing it; build units without the required researches; build with negative amounts                                               |
| Planets                  | abandon a planet of another player or the principal one; learn from the error whether a foreign planet is principal; choose when the order runs; duplicate units or stock by repeating it                                                                                                                              |
| Fleets                   | send units of another player or from a planet without them; send defenses; exceed fleet slots or capacities; break the fleet type rules (explore = one probe, no resources); receive the units back twice; change a fleet in flight, except for recalling an own outbound one or turning off its automatic exploration |
| Exploration / fog of war | see an unexplored planet, or that it is special; see the resources/units of another player planet outside a report; see invisible units in exploration or transit without detection                                                                                                                                    |
| Messages                 | read, mark, delete or count messages of another player; choose the player with a parameter; learn if a message of another player exists                                                                                                                                                                                |
| Ranking                  | see it without a session; find in it an email, an internal id, resources or planets                                                                                                                                                                                                                                    |
| Server status            | see it without a session; find in it a name, a player id, a planet, the data of a task or the message of an exception                                                                                                                                                                                                  |
| Tasks                    | read or cancel tasks of another player; list their tasks or a pending conquest in the task log; find the name of an unexplored planet in it; order a fleet with a special unit that is not discovered to read its stats in the answer, `GET /task` or the log; create tasks for another player; schedule in the past   |

## Known security issues

Found while writing this document. Each one should be fixed in its own pull request; remove it
from the list when fixed.

| Severity | Issue                                                                                 |
| -------- | ------------------------------------------------------------------------------------- |
| Low      | Sessions last 7 days and can not be revoked (no refresh token / logout on the server) |

## Production server

How each point is covered. The [deployment guide](deployment.md) has the details. Review it in every change of the production
files.

- [x] **Only 80 and 443 are public.** The other services publish no port, and MongoDB is in a network without internet. No
      container is privileged or mounts the Docker socket.
- [x] **HTTPS always**, with HSTS. The administration interface of Caddy is disabled.
- [x] **Real IP in the rate limits.** Caddy replaces the `X-Forwarded-For` of the client, and `TRUST_PROXY` is only `true`
      because auth is not reachable without Caddy.
- [x] **CORS** only accepts `https://DOMAIN`.
- [x] **Minimum permissions.** auth and the game have different users of MongoDB, and each one only reads and writes its database.
      Node.js runs without privileges. Each container only receives its own variables.
- [x] **Secrets** are only in `/etc/galactic/production.env`, for `root`. They are not in Git, in the images, in the Docker
      build, in the arguments of a build or in GitHub Actions. Missing, empty or short secrets stop the release, and the services
      reject a short `JWT_SECRET` in production.
- [x] **Logs** have no tokens, passwords, activation links or bodies. They have IPs, and Docker deletes the old ones.
- [x] **Published versions do not change**: images by digest, and only from a push of a tag of `main`. A manual run never publishes, and
      only the job that publishes can write in GitHub.
- [x] **A failed release leaves the game closed.** The web, the APIs and the engine are stopped, and two migrations cannot run at once.
- [x] **The tests do not touch the data.** The smoke test only uses and deletes resources with its own name.
- [ ] **The registration is open.** It must be restricted before opening the game to the internet. Not sharing the address is not a protection.
- **Accepted risks**: `root` of the server, and anybody in the group `docker`, can read all the secrets. There are no backups. The public
  repository shows the content of the game, also the special planets.

## Deployment authorization

Scope surface and orbit queries by player and planet for orders. The engine
validates personal discovery at departure, including scheduled starts. The API
checks mission shape and route. Only an owner may load from planetary stock.
Visiting players can move their own orbital cargo. Never expose a foreign stock
balance through the player endpoint or orbital cargo in public reports. Validate
the linked flight and delivery amount before settlement.

## Engine task boundary

The API authenticates the caller and validates requests. Treat stored tasks as untrusted
during execution too. Validate the version, type, IDs, quantities and payload before dispatch.
Recheck ownership, balances, active work and linked finish IDs in the transaction. Reject
invalid payloads without invoking recovery code that expects valid player data. Keep usernames,
emails, payloads and raw database errors out of engine logs. Regression coverage lives in
`taskExecution.test.ts`, `engineTransactions.test.ts` and the individual handler suites.

## Colonization

The authenticated sender must have personally explored the destination. Apply deployment
checks at departure. Require at least one troop at departure and arrival. Recheck exploration, vacancy and planet capacity at arrival under the
engine lock. Never overwrite an owner or credit a failed mission's cargo to the target.
See the simultaneous arrival and return tests in `deployment.test.ts`.

## Conquest

The API derives the conqueror from the session and checks the shape and the cargo. It does not say
whether the target is a principal planet, as the player may not have explored it. The engine checks
the exploration first, so an unexplored destination always gives the same error, and only then
rejects a principal planet. It decides the rest at arrival and at expiry. A
conquest task must match an active conquest of its planet by ID and time, so a forged, stale or
repeated task cannot cause a battle or transfer a planet. A conquered planet changes owner
only in `transferPlanet`, in the same transaction as the battle, the stock and the player's colonies.
The planet limit is checked at that moment. The active builds are refunded and cancelled there too,
so they return their cost once and cannot deliver units later. A build whose finish task is already
closed is removed without a refund.

An alliance change cancels the conquests that it invalidates in its own transaction. It only touches
the tasks linked to those conquests.

A conquest is more public than the information of its planet. Expose only the conqueror, their
alliance and the end time, and only to players who explored the planet, own it, are allied with its
owner or have units there. Allies of the owner see it on purpose without exploring the planet, so
that they can help. Never expose the stock, the queues, units, player
IDs or task IDs. An unexplored planet shows only its coordinates. Only the conqueror receives
the reason of a failure, as it reveals which forces remain. See `conquest.test.ts` in the engine
and the fleet, galaxy and message tests in the API.
