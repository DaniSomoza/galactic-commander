# Known issues and technical debt

Prioritized list of known problems (the security issues are listed in
[security.md](security.md#known-security-issues)). Do not fix them as a side effect of other work: each item
should be its own pull request (propose it first). Remove the item when it is fixed.

## High priority (correctness and robustness)

1. **Expensive populates.** `playerRepository` populates deeply in every query, executed many
   times per engine cycle. Inside a transaction every query is a round trip to the database: fewer
   queries per task is the main performance improvement left for the engine.

## Architecture

2. **Cross-package imports.** The API imports `game-engine/dist/...` and `game-engine/models/...`;
   the frontend imports `game-engine/src/...` and `game-api-microservice/src/...`. No package has
   a public API. Proposal: a `shared` package with the types and the pure game functions.
3. **Duplicated types.** Engine types (`IPlanet`, `IUnit`...) and API types (`PlanetType`,
   `UnitType`...) are maintained by hand. Derive the API types (`Omit`/`Pick`) or generate them.
4. **Task type registry.** `TaskData<T>` is a chain of conditional types, `cleanTaskDataFields`
   distinguishes types with `'field' in data` and `processTasks` hardcodes every step. A registry
   `type → { schema, handler, priority, onError }` would scale better for battles and
   new fleet types.
5. **Repeated code in the API.** Every service looks for the universe and the player; every
   controller repeats the JWT + try/catch block. Use a Fastify `preHandler` for the session, a
   `setErrorHandler` and a helper to load the player.
6. **Error codes are strings** shared by engine, API, frontend and tests. Fleet, research and
   build units errors already have constants (`engine/errors/`); do the same for the other domains.
   `GameEngineError` and the API `AppError` are unrelated classes.
7. **Task creation is duplicated** (`TODO: implement createBaseTask helper function`).

## Frontend

8. **Server state handled by hand** (polling, callbacks, `loadPlayer()` everywhere). React Query
   or SWR would simplify the contexts and the polling.
9. **Big components with duplicated JSX** (e.g. the galaxy/sector/system selectors of
   `GameGalaxiesPage`). Some texts are not translated yet.
10. Missing features in the UI: scheduling researches and unit builds (the "Schedule" buttons are
    stubs), the tasks page (pending/scheduled tasks), ranking, resources, specials and alliance
    pages.

## Tooling and infrastructure

- `yarn audit`: the remaining known vulnerabilities (moderate) are in `glob`/`minimatch`, pinned by
  the latest `jest` and `nyc` (test tooling only, not in the runtime images).

11. `yarn lint:check` only checks `.ts` files: the frontend `.tsx` files are not linted in CI.
    The new React Compiler rules of `eslint-plugin-react-hooks` 7 (`set-state-in-effect`,
    `purity`) are warnings until the effects that set state and the `Date.now()` calls during
    render are refactored.
12. The base `tsconfig.json` is the generated default with everything commented; consider
    `noUncheckedIndexedAccess` and `noImplicitReturns`.
13. Each service Dockerfile builds the whole monorepo (4 full builds).
14. The email transport is hardcoded to Gmail SMTP (`lib/email.ts`) and send errors are only
    logged. Make the SMTP host/port configurable and use a local SMTP catcher (Mailpit) in
    development.
12. Logging: the engine uses `console.log`; a structured logger (pino, already used by Fastify)
    would help to debug the engine cycles.

## Game rules not implemented (known gaps)

- `INTERGALACTIC_TRAVEL_BONUS` and the race `intergalacticTravelThreshold` are not checked by the
  fleets.
- Research and unit build tasks do not notify the player when they fail (only fleets have an
  `onError` handler).
- Units with a bonus are never removed from the perks (no battles yet).
