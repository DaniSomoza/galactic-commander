# Known issues and technical debt

Prioritized list of known problems (the security issues are listed in
[security.md](security.md#known-security-issues)). Do not fix them as a side effect of other work: each item
should be its own pull request (propose it first). Remove the item when it is fixed.

## High priority (correctness and robustness)

- **Recover persistently failing tasks.** A rule rejection commits ERROR and its recovery
  actions. An unexpected exception aborts the cycle. A persistent failure can leave the same
  PENDING task at the head of the queue, delaying every later action. Current log attempts
  are local to one execution.
  Before replaying anything, read the committed task and linked entities, especially after
  an ambiguous commit. Never manually mark a finish as successful to unblock the queue.
  In a separate PR persist attempt count, last safe failure code and nextRetryAt, with bounded
  exponential backoff and an explicit blocked state. Preserve ordering for dependent actions,
  including active research, construction and flights. Provide audited operator repair and
  idempotent retry. Test crashes, ambiguous commits, permanent failures, restarts and recovery
  without duplicate charges or rewards.
- **Recover flights after a rejected arrival.** If the current finish task is
  rejected, the fleet can remain in flight with no pending arrival. It still uses a
  slot and the owner receives no inbox notification. A stale duplicate with a
  different task ID can safely fail while the real arrival remains pending.
  Check the fleet's current `taskId`, arrival time and task status before intervening.
  Never replay an old leg or credit cargo or units manually. A follow-up should
  reconcile the current leg atomically, notify the owner and test that a retry
  cannot duplicate units, loot or deposits. Unexpected transaction failures already
  retry pending work and need no replacement task.
- **`yarn start:frontend` fails.** `GameAlliancePage` imports a value from `game-engine/dist`, which is
  CommonJS, and the Vite dev server cannot load it. The production build works.
- **Measure database cost.** Profile query counts and transaction latency for production,
  research, builds and flights before reducing remaining population of related documents.

## Architecture

- **Late retries and stale edits.** Queue commands replace the full waiting list. After
  the first start runs, a repeated submission can mean another level or batch. A stale
  edit from another tab can also overwrite a newer waiting list. If needed, introduce
  request IDs or queue revisions. The engine still checks resources and slot availability
  for every start.

- **Engine statistics with several replicas.** Each engine keeps its own open second, so a second whose
  batches are done by two engines is counted by both. An engine that starts while another one runs also
  continues with the open second of the first one, and its past work can be counted twice. Only the
  [server status](alpha/11-engine-status.md) is affected: the processing lock still gives each task to one
  engine. Accepted for the alpha, which has one engine.

- **Cross-package imports.** The API imports `game-engine/dist/...`;
  the frontend imports `game-engine/src/...` and `game-api-microservice/src/...`. No package has
  a public API. Proposal: a `shared` package with the types and the pure game functions.
- **Duplicated types.** Engine types (`IPlanet`, `IUnit`...) and API types (`PlanetType`,
  `UnitType`...) are maintained by hand. Derive the API types (`Omit`/`Pick`) or generate them.
- **Repeated code in the API.** Several controllers load the player and each
  controller repeats the JWT + try/catch block. Use a Fastify `preHandler` for the session, a
  `setErrorHandler` and the existing player lookup helper.

## Frontend

- **Server state handled by hand** (polling, callbacks, `loadPlayer()` everywhere). React Query
  or SWR would simplify the contexts and the polling.
- **Big components with duplicated JSX** (e.g. the galaxy/sector/system selectors of
  `GameGalaxiesPage`). Some texts are written in English instead of using a translation key.
- Missing features in the UI: scheduling researches and unit builds (the "Schedule" buttons are
  stubs), cancelling scheduled orders, resources and specials pages.

## Tooling and infrastructure

- `yarn audit`: the remaining known vulnerabilities (moderate) are in `glob`/`minimatch`, pinned by
  the latest `jest` and `nyc` (test tooling only, not in the runtime images).

- The new React Compiler rules of `eslint-plugin-react-hooks` 7 (`set-state-in-effect`,
  `purity`) are warnings until the effects that set state and the `Date.now()` calls during
  render are refactored.
- The base `tsconfig.json` is the generated default with everything commented; consider
  `noUncheckedIndexedAccess` and `noImplicitReturns`.
- Each local service Dockerfile builds the whole monorepo (4 full builds). `Dockerfile.prod` builds it once and could
  replace them.
- Email errors are only logged, so a user who does not get the activation email cannot ask for another one. Add a
  local SMTP catcher (Mailpit) to `docker-compose.yml` for development.

## Game rules not implemented (known gaps)

- `INTERGALACTIC_TRAVEL_BONUS` and the race `intergalacticTravelThreshold` are not checked by the
  fleets.
- Research and unit build tasks do not notify the player when they fail: their `onError`
  handlers only continue the queue (only fleets send a message to the player).
- Measure the cost of rebuilding unit perks after combat for players with many fleets.
