# Development guide

## Setup

Requirements: Node.js 24 LTS (>= 24.10, see `.nvmrc`), Yarn 1 and Docker.

```bash
cp .env.example .env
yarn install
yarn build
```

- The auth and game API services do not start without `JWT_SECRET` (defined in `.env.example`).
- **Whole game in Docker**: `docker-compose build && docker-compose up` (use `up --build` after
  changing code: `up` alone reuses the old images). Frontend at `http://localhost:3000`.
- **Frontend dev server**: `yarn start:frontend` (Vite, uses the `VITE_*` variables of `.env`),
  with the backend running in Docker.
- **User activation** needs an email account (`EMAIL_USERNAME`, `EMAIL_PASSWORD`: a Gmail address
  and an [app password](https://myaccount.google.com/apppasswords)). `EMAIL_HOST`, `EMAIL_PORT` and `EMAIL_FROM` set
  another SMTP server, or a local mail catcher without account. Without email, activate the
  user in the database:

  ```bash
  docker-compose exec mongo mongosh -u user -p pass --authenticationDatabase admin auth --eval 'db.users.updateOne({ email: "you@example.com" }, { $set: { isActivated: true } })'
  ```

## Testing

| Package               | Runner | Command                                     | Notes                                         |
| --------------------- | ------ | ------------------------------------------- | --------------------------------------------- |
| game-engine           | jest   | `yarn workspace game-engine test`           | in-memory MongoDB, real models                |
| game-api-microservice | jest   | `yarn workspace game-api-microservice test` | build the game-engine first; Fastify `inject` |
| auth-microservice     | jest   | `yarn workspace auth-microservice test`     | the email library is mocked                   |
| frontend              | vitest | `yarn workspace frontend test`              | jsdom + Testing Library                       |

- The backend tests use `mongodb-memory-server`, which downloads a `mongod` binary from
  `fastdl.mongodb.org` the first time. Without access to it, use a local binary:
  `MONGOMS_SYSTEM_BINARY=/path/to/mongod`. The engine and game API tests run a single node replica set
  (`MongoMemoryReplSet`) because the engine uses transactions.
- Every test starts with a fresh database (`src/test/testSetup.ts`): the engine clock, two
  planets, the production researches and races, the mocked units (`test/mocks/unitMocks.ts`)
  and a pirate player (`PLAYER_TEST_1_PIRATE`) with the principal planet `1:1:1:1`.
- Engine tests create a task and run it through `processTasks` (see
  `test/helpers/fleetTestHelpers.ts`), then assert the task status/`errorDetails` and the
  database state. Scheduled tasks are run at their `executeTaskAt` second.
- Frontend tests render components inside `TranslationsProvider` (Spanish by default, so the
  assertions use the Spanish texts) and mock the contexts with `vi.mock` when needed.

Follow the [code style guide](code-style.md) and run these checks before pushing.

```bash
yarn workspace game-engine build && yarn test
yarn lint:check
cd packages/frontend && npx tsc -b && npx eslint src
```

### Engine benchmark

Run `yarn workspace game-engine build` then `yarn workspace game-engine benchmark`.
The script seeds an isolated temporary MongoDB replica set. It advances the game
clock between batches of 60 registrations, build starts, build completions,
local attacks, exploration, returns, research, two-sided battles and the start and end of conquests. Scout flights
are synchronized to measure one arrival batch. Each line reports elapsed wall time
and MongoDB commands for one engine cycle. Use
`BENCH_LATENCY=1 yarn workspace game-engine benchmark` to add a TCP proxy with
a 1 ms timer in each direction. Actual delay depends on timer scheduling.
The script checks that every pending task completed. Compare the same script
on both builds with other workloads stopped.
Local timings vary and do not predict sustained throughput or large battles.

`node scripts/benchmarkQueues.cjs [build]`, from `packages/game-engine`, measures the
[queues with rejected items](architecture.md#consecutive-rejections): time, commands, transactions and
batches. Pass the path of another `dist` to compare two builds. `BENCH_RUNS` and `BENCH_CROWD_RUNS`
change the number of runs.

## Recipes

### New game rule or formula

1. Add a pure function in `game-engine/src/domain/<domain>/<functionName>.ts` (default export).
   Use structural types (`Pick<IPlayer, 'perks'>`, `{ unit: Pick<IUnit, ...> }`) when the frontend
   needs to call it with API types.
2. Unit test it (`game-engine/src/test/*Helpers.test.ts`).
3. Use it in the engine handler and, if useful, in the frontend (to show durations, costs...).

### New task type

1. Extend `domain/types/ITask.ts` (type constant and payload map) and the strict schema in
   `domain/tasks/taskValidation.ts`. Check pending documents before changing a schema.
2. Use `application/tasks/taskFactory.ts` for creation. Pass the parent for continuations.
3. In `application/tasks/process*Task.ts`, reload current state, apply pure domain decisions and
   persist sequentially. Return saved child tasks for later phases. Throw a coded
   `GameEngineError` on rule violations. Keep notifications and queue recovery in `onError`.
4. Register the handler, priority and optional error handler in `application/tasks/taskRegistry.ts`.
   Finish before start. Test conflicts, rollback, retries and malformed data.
5. API: route + controller (Joi) + service (static validations, `checkExecuteTaskAt`) and mirror
   the types in `game-api-microservice/src/types/Task.ts`.
6. Tests in the engine and in the API.

### New fleet type

1. Add the mission to `fleetTypes` in `domain/types/IFleet.ts`. The API reuses `FleetTypes`.
2. Put pure rules in `domain/fleets`. Check the order in `planFleet` and the departure
   in `startFleet`. Use the existing fleet error codes.
3. Use `scheduleFlight` for both legs. Store the journey on the fleet and only
   `{ fleetId }` in the arrival task data.
4. Define combat participation in `application/engine/processArrivals.ts` and
   `prepareForces.ts` where needed. Validate the flight in `loadArrival` and handle
   the mission in `settleArrival`, both in `application/tasks/fleetArrival.ts`. A mission that
   stays at the destination belongs in `domain/fleets/staysAtDestination.ts`.
5. Add the API endpoint with static validation, frontend actions and translations.
   Test simultaneous arrivals, stale tasks and rollback with the other missions.

### New message type

1. `game-engine/src/domain/types/IMessage.ts`: type constant, `*MessageData`, add it to `MessageType` and
   `MessageData<T>`.
2. Factory in `application/messages/create*Message.ts` (returns an unsaved `MessageModel`; the handler
   saves it with the rest of the documents).
3. API: `types/Message.ts` (discriminated union) and a branch in `utils/cleanMessageFields.ts`.
4. Frontend: title/icon in `components/messages-inbox/MessagesInbox.tsx` and a detail component
   rendered in `pages/game/GameMessagesPage.tsx`.

### New game content (race, research, unit)

1. Add it in `game-engine/src/assets` (names and descriptions are translation keys).
2. Add the translations (English and Spanish) and the image (`frontend/public` +
   `frontend/src/utils/getImage.ts`).
3. Before the alpha starts, reset the local database (see [Migrations](#migrations)). From then on, add
   a migration.

### Migrations

`migrate-mongo` runs the pending files of `game-engine/src/migrations` and records them in the `changelog` collection.
Each file runs once in each database. In local, it happens when the engine container starts, before the engine. In
production, it is a [step of the release](deployment.md#update), with the APIs and the engine stopped.

**Before the alpha 0.0.1 starts** there is no data to keep, so do not add migrations. Update assets or model defaults and
reset the local database. With Docker Compose, stop the stack, remove the project's local `mongo_data`
volume and start it again. This deletes local accounts and progress, and the seed migrations fill the
empty database. Restarting the container alone keeps the data.

**From the start of the alpha** player data must be preserved. The content is seeded only once, so changing an asset
does not change an existing database. A change of stored data needs two things in the same pull request:

1. The asset or the model default, for new databases.
2. A **new** migration file, for the existing ones.

A new optional field, a new screen or a new formula need no migration. Rules to write one:

- **Never edit or rename a migration that has already run.** It would not run again. Add another file.
- **It can run twice.** On an empty database the seeds already use the new assets, so the migration must find nothing to
  do there. It has no transaction either, so it must be able to continue after a failure. Prefer
  `updateOne` with `$set` and upserts by name to inserts and increments.
- **Update the copies.** Some documents store a copy of the content:
  - the bonuses of `player.perks`, from the race, researches and units. Calculate them again;
  - unit names in `flight` and `result` of the tasks, in points and in messages. Do not rename a unit without
    updating them.
- **Pending tasks run with the new code.** Keep their data valid, or update them in the migration.
- **Never delete a unit, research or planet that something references.**
- **Indexes.** Mongoose creates the new ones, but never deletes the old ones.
- **Say if the previous version accepts the result**, in the pull request. There are no backups, so it decides if a
  [rollback](deployment.md#rollback) is possible.
- **Test it** with a database that has players, twice in a row, and with an empty one.

Changing costs or durations does not affect the works that have already started: they keep their values. The
update procedure is in [Deployment](deployment.md#update).

### New API endpoint

1. Path constant in `routes/constants.ts` (the frontend imports it too).
2. Route → controller (Joi schema, JWT, `handleErrorResponse`) → service.
3. Response types in `types/` and `clean*Fields` for the documents.
4. Frontend endpoint in `src/endpoints/game/` (one file per domain, e.g. `fleetsEndpoints.ts`).

### New frontend text

Add the key to `english.json` **and** `spanish.json` (append it, keep the existing order and blank
lines) and use `translate('KEY', ...args)`.

## Git and pull requests

- Start each feature on a new branch from `main` and open a pull request against `main`.
  If it depends on an unmerged change, branch from and target that change's branch instead.
- When asked to update an existing PR directly, use its head branch. Push follow-up commits
  there and wait for the repository owner to review and merge. Never merge on the owner's behalf.

- One feature per pull request, with tests. Describe what changed and what was not verified.
- Include the [security checklist](security.md#feature-checklist) items that apply and the
  negative tests that cover them.
- Keep the commits focused; do not mix refactors of unrelated code with features.
- The CI (`.github/workflows`) runs the linter and the tests (with coverage) on every pull request.

## Production files

`Dockerfile.prod`, `docker-compose.prod.yml` and `deploy/` are independent of the local environment. The
[deployment guide](deployment.md) explains them. When you change them, run the
[two tests](deployment.md#test-it-in-your-computer): `deploy/release.test.sh` and the smoke test.

- A new environment variable needs: `.env.example`, the service in `docker-compose.prod.yml`,
  `deploy/production.env.example` and the table of the guide. If it is secret, only the services that use it receive it.
- `.env` never enters a Docker build. The public `VITE_*` variables are build arguments in `docker-compose.yml`, and they are
  fixed in `Dockerfile.prod`.
- A new workspace needs its `package.json` and its `dist` in `Dockerfile.prod`.

## Deployment boundary

Run each game in a separate environment with its own MongoDB. The engine creates its clock and lock on
startup. A normal restart or update keeps the volume. Old local databases can have documents and indexes of
earlier versions: before the alpha starts, reset them (see [Migrations](#migrations)).
