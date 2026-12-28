# AGENTS.md

Context and rules for AI coding agents (and humans) working on this repository.
Read this file first. The details live in [`docs/`](docs/):

| Document                                     | Read it when                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| [docs/game.md](docs/game.md)                 | you need to understand the game rules and its concepts                     |
| [docs/architecture.md](docs/architecture.md) | you touch the engine, the task system, the API or the data                 |
| [docs/development.md](docs/development.md)   | you add a feature: step by step recipes and testing guide                  |
| [docs/tech-debt.md](docs/tech-debt.md)       | before refactoring: known issues and the agreed priorities                 |
| [docs/roadmap.md](docs/roadmap.md)           | you design a feature: project status and where the game is going           |
| [docs/alpha.md](docs/alpha.md)               | you implement a feature of the alpha 0.0.1: plan, order and open decisions |
| [docs/deployment.md](docs/deployment.md)     | you touch the production images, configuration, releases or server         |
| [docs/security.md](docs/security.md)         | **always**: security checklist of every feature                            |

## What is this project

**Galactic Commander** is a browser based space strategy game (in the spirit of OGame) with
races, special units, heroes and special planets that give bonuses to the players. Players
research technologies, build troops/spaceships/defenses on their planets and send fleets
(exploration, deployment and colonization) across a galaxy of planets.

It is a TypeScript monorepo (Yarn 1 workspaces, Node 24 LTS, see `.nvmrc`) with 4 packages:

| Package                          | What it is                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `packages/game-engine`           | Game rules, Mongoose models, repositories, migrations and the **engine loop** that processes the game tasks every second |
| `packages/game-api-microservice` | Fastify REST API of the game. It only **creates tasks** and reads data                                                   |
| `packages/auth-microservice`     | Fastify REST API for users: register, email activation, login (JWT)                                                      |
| `packages/frontend`              | React 18 + Vite + MUI SPA (translations in English and Spanish)                                                          |

Each deployment hosts one game. Its services share one MongoDB. `docker-compose.yml` runs everything locally.
`docker-compose.prod.yml`, `Dockerfile.prod` and `deploy/` are production, and never mix with the local files.

## The core idea: everything is a task

The API never changes the game state directly. It validates the request and creates a **task**
(`START_RESEARCH_TASK`, `START_BUILD_UNITS_TASK_TYPE`, `START_FLEET_UNITS_TASK`...) with an
optional `executeTaskAt` (scheduled tasks). The **game engine** processes the pending tasks
second by second, in a fixed priority order, validates the game state at that moment and
applies the changes (often creating the next task, like `FINISH_*`). See
[docs/architecture.md](docs/architecture.md).

**Validation rule** (agreed, apply it to every feature):

- The **API** validates only what does not depend on the game state at execution time: request
  shape (Joi), that player/planets/units exist, fixed rules (e.g. an explore fleet is
  a single probe without resources) and that `executeTaskAt` is in the future
  (`utils/checkExecuteTaskAt.ts`).
- The **engine** validates the game state when the task is executed: resources, units in the
  planet, fleet slots, active builds, requirements... A player can schedule a task that is not
  valid _yet_ (e.g. a fleet with a probe that is still being built).
- Rule rejections store `errorDetails`. A rejected fleet departure also sends a
  `FLEET_ERROR_MESSAGE` through `onError`. Rejected arrivals currently have no inbox notification.
- **Consistency** — Hold the engine lock and commit state changes with task statuses.
  Each task has its own MongoDB transaction except fleet arrivals, which share one
  transaction per simulation second in `processArrivals`. Validate individual arrivals
  before applying effects. On unexpected failure, log and rethrow so the next cycle can
  retry pending work. Keep queries and saves sequential inside transactions (no
  `Promise.all`). Validate before writing and put rejection side effects in `onError`
  for handlers that run individually.
  See [consistency and recovery](docs/architecture.md#consistency-locks-and-transactions).

## Commands

Run from the repository root unless stated otherwise.

```bash
yarn install                 # install all the workspaces
yarn build                   # build in order: game-engine -> auth -> game-api -> frontend
yarn test                    # all the tests (jest in the backend, vitest in the frontend)
yarn lint:check              # ESLint across packages + Prettier
yarn start:frontend          # Vite dev server (uses the .env VITE_* variables)
docker-compose build && docker-compose up   # whole game locally (copy .env.example to .env)
```

- `game-api-microservice` imports `game-engine/dist/...`: **build the game-engine before**
  type checking or testing the API (`yarn workspace game-engine build`).
- Backend tests use `mongodb-memory-server` (a real `mongod` in memory; the engine tests use a
  replica set because of the transactions). In a sandbox without
  internet access to `fastdl.mongodb.org`, point it to a local binary:
  `MONGOMS_SYSTEM_BINARY=/path/to/mongod yarn workspace game-engine test`.
- **Node.js >= 24.10** is required (`.nvmrc`, `engines`): the `.env` file is loaded with the native
  `process.loadEnvFile` (no dotenv) and the auth and game API tests run Jest with
  `--experimental-vm-modules` (set in their `test` scripts) to load ESM-only dependencies.
- Frontend checks: `cd packages/frontend && npx tsc -b && npx vitest run && npx eslint src`

## Rules

Follow [Git and pull requests](docs/development.md#git-and-pull-requests) for every feature.

1. **Keep the task architecture**: no game state changes in the API; new mechanics are new task
   types (or new fleet types) processed by the engine. Follow the validation rule above.
2. **Pure functions for game formulas** in `game-engine/src/domain/<domain>/` (one function per
   file, default export). They are reused by the frontend, so they must not touch the database.
3. **Every new feature has tests**: engine handlers (`game-engine/src/test`), API endpoints
   (`game-api-microservice/src/test`) and frontend components (`frontend/src/test`).
4. **Translations**: every user visible text uses `translate('KEY')` and the key is added to
   **both** `frontend/src/translations/english.json` and `spanish.json`. Game content names are
   translation keys too (`PIRATES_RACE_NAME`, `SPACESHIP_PIRATE_CRUISER_NAME`...).
5. **API responses go through the `clean*Fields` utils** (`game-api-microservice/src/utils`):
   never return Mongoose documents. Never return data the player should not see (e.g. the
   resources of other players' planets, invisible units).
6. **[Code style](docs/code-style.md)** Always use braces for every branch and loop, even for a
   single statement. Use Prettier (`printWidth` 100, no semicolons, single quotes, no trailing commas),
   ESLint, TypeScript `strict`. Every file of the repository is formatted with Prettier and
   `yarn lint:check` checks all of them (code, configuration and documentation).
7. **Game content and data** — Update the assets in `game-engine/src/assets` or the model
   defaults. Until the alpha 0.0.1 starts (it has not started yet, see [docs/alpha.md](docs/alpha.md)),
   do not add migrations: reset the local database and let the existing ones seed it. **From the start
   of the alpha the data of the players is never deleted**: a change that affects stored data also needs
   a new migration. See [Migrations](docs/development.md#migrations).
8. **Errors**: the engine throws `GameEngineError` with a code of the `gameErrors` catalog
   (`domain/errors/`): the task stores it in `errorCode` and its message in `errorDetails`. Add new
   codes to the domain error constants. The API throws the `auth-microservice/dist/errors/*` errors
   (`NotFoundError`, `BadRequestError`, `ConflictError`...) and controllers use
   `handleErrorResponse`.
9. **Security checklist**: every feature goes through [docs/security.md](docs/security.md)
   (authentication, ownership, input validation, game state integrity, fog of war, concurrency
   and negative tests). The pull request says which items apply and how they are covered.
10. Do not add features or refactors that were not requested; propose them instead
    ([docs/tech-debt.md](docs/tech-debt.md) lists the known ones).
11. Never commit secrets (`.env`) and do not rewrite the git history of shared branches.

## Where things are

```
packages/game-engine/src/
  assets/          races, researches and units (game content)
  domain/          game rules, task validation, errors and types
  application/     engine cycles, task handlers, factories and messages
  infrastructure/  MongoDB models and repositories, logging and metrics
  migrations/      migrate-mongo migrations (run when the engine starts)
  test/            jest tests, mocks/ and helpers/
packages/game-api-microservice/src/
  routes/ -> controllers/ (Joi + JWT) -> services/ -> game-engine repositories
  types/           API response types (also imported by the frontend)
  utils/           clean*Fields (response DTOs), checkExecuteTaskAt
packages/auth-microservice/src/      users, JWT (lib/jwt.ts), errors/ shared with the game API
packages/frontend/src/
  pages/ components/ store/ (React contexts) endpoints/ (axios) hooks/ utils/ translations/
```
