# Known issues and technical debt

Prioritized list of known problems (the security issues are listed in
[security.md](security.md#known-security-issues)). Do not fix them as a side effect of other work: each item
should be its own pull request (propose it first). Remove the item when it is fixed.

## High priority (correctness and robustness)

- **Recover persistently failing tasks.** A rule rejection commits ERROR and its recovery
  actions. An unexpected exception aborts the cycle. A persistent failure can leave the same
  PENDING task at the head of the queue, delaying every later action. Current log attempts
  are local to one execution. Alert on repeated task_failed events for one task ID.
  Before replaying anything, read the committed task and linked entities, especially after
  an ambiguous commit. Never manually mark a finish as successful to unblock the queue.
  In a separate PR persist attempt count, last safe failure code and nextRetryAt, with bounded
  exponential backoff and an explicit blocked state. Preserve ordering for dependent actions,
  including active research, construction and flights. Provide audited operator repair and
  idempotent retry. Test crashes, ambiguous commits, permanent failures, restarts and recovery
  without duplicate charges or rewards.
- **Make Fleet authoritative before combat.** A finish payload duplicates units and cargo.
  A battle could reduce ten ships to six while the task still carries ten. Crediting that
  snapshot would resurrect four ships. The current guard rejects a mismatch with INVALID_FLEET.
  This can leave an active fleet without a pending arrival. Inspect both documents and the
  flight history before reconciliation. Do not copy the snapshot back into the fleet.
  In a separate PR store owner, route, state, surviving units, cargo and version on Fleet.
  Schedule only fleetId and an expected version or event ID. Read and conditionally transition
  the fleet in the arrival transaction, credit survivors exactly once and keep snapshots only
  for reports. Define combat vs arrival ordering, replace obsolete arrivals on state changes
  and close destroyed fleets without returning units. Drain or migrate legacy tasks before
  switching formats. Test partial and total losses, cargo changes, duplicate and stale finishes,
  rollback and conservation of units across both planets and fleets.
- **Measure database cost.** Profile query counts and transaction latency for production,
  research, builds and flights before reducing remaining population of related documents.

## Architecture

- **Late retries of queue edits.** Research and unit queue updates still run in the API
  outside the engine lock, now in transactions. Once the queued start has been processed,
  a repeated submission is indistinguishable from intentionally ordering another batch or
  level. A stale full-list edit can also replace a newer list. If stronger guarantees are
  needed, consider request IDs for retries and queue revisions for stale edits.

- **Cross-package imports.** The API imports `game-engine/dist/...`;
  the frontend imports `game-engine/src/...` and `game-api-microservice/src/...`. No package has
  a public API. Proposal: a `shared` package with the types and the pure game functions.
- **Duplicated types.** Engine types (`IPlanet`, `IUnit`...) and API types (`PlanetType`,
  `UnitType`...) are maintained by hand. Derive the API types (`Omit`/`Pick`) or generate them.
- **Repeated code in the API.** Every service looks for the universe and the player; every
  controller repeats the JWT + try/catch block. Use a Fastify `preHandler` for the session, a
  `setErrorHandler` and a helper to load the player.

## Frontend

- **Server state handled by hand** (polling, callbacks, `loadPlayer()` everywhere). React Query
  or SWR would simplify the contexts and the polling.
- **Big components with duplicated JSX** (e.g. the galaxy/sector/system selectors of
  `GameGalaxiesPage`). Some texts are not translated yet.
- Missing features in the UI: scheduling researches and unit builds (the "Schedule" buttons are
  stubs), the tasks page (pending/scheduled tasks), ranking, resources, specials and alliance
  pages.

## Tooling and infrastructure

- `yarn audit`: the remaining known vulnerabilities (moderate) are in `glob`/`minimatch`, pinned by
  the latest `jest` and `nyc` (test tooling only, not in the runtime images).

- The new React Compiler rules of `eslint-plugin-react-hooks` 7 (`set-state-in-effect`,
  `purity`) are warnings until the effects that set state and the `Date.now()` calls during
  render are refactored.
- The base `tsconfig.json` is the generated default with everything commented; consider
  `noUncheckedIndexedAccess` and `noImplicitReturns`.
- Each service Dockerfile builds the whole monorepo (4 full builds).
- The email transport is hardcoded to Gmail SMTP (`lib/email.ts`) and send errors are only
  logged. Make the SMTP host/port configurable and use a local SMTP catcher (Mailpit) in
  development.

## Game rules not implemented (known gaps)

- `INTERGALACTIC_TRAVEL_BONUS` and the race `intergalacticTravelThreshold` are not checked by the
  fleets.
- Research and unit build tasks do not notify the player when they fail: their `onError`
  handlers only continue the queue (only fleets send a message to the player).
- Units with a bonus are never removed from the perks (no battles yet).
