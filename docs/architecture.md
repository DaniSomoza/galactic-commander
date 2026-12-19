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
  `/galaxy`, `/fleet/explorePlanet`, `/messages`, `/task`, see `src/routes/constants.ts`). It
  validates the JWT with the auth library and **creates tasks**; it never changes the game state.
  Database `game`.
- **game-engine**: a Node process (`src/index.ts`) that runs `gameEngine()` every second. It also
  contains the shared game code: models, repositories, types, game formulas and migrations.
- **frontend**: React 18 + Vite + MUI SPA, served by nginx in Docker
  (`packages/frontend/nginx.conf` returns `index.html` for the SPA routes).

## The task system

A task (`types/ITask.ts`, `models/TaskModel.ts`) has a `type`, typed `data`, a `status`
(`PENDING`, `PROCESSED`, `ERROR`, `CANCELLED`), an optional `executeTaskAt` (null = as soon as
possible), a `history` and `errorDetails`.

### Lifecycle

1. The API validates the request and creates a `START_*` (or `NEW_PLAYER_TASK`) task.
2. Every second, `engine/processUniverse.ts` takes the pending tasks of each universe
   (`executeTaskAt <= now` or null) and `engine/processTasks.ts` groups them by second.
3. For each second, in this **fixed order**:

   - step 0: resource production of the planets of the players involved
   - step 1: `NEW_PLAYER_TASK`
   - steps 2 and 3: `FINISH_RESEARCH_TASK`, then `START_RESEARCH_TASK`
   - steps 4 and 5: `FINISH_BUILD_UNITS_TASK`, then `START_BUILD_UNITS_TASK_TYPE`
   - steps 6 and 7: `FINISH_FLEET_UNITS_TASK`, then `START_FLEET_UNITS_TASK`

   Finish tasks run before start tasks of the same kind, so a queue can continue in the same
   second (a finished research starts the next one of the queue). Some steps read the pending
   tasks again from the database to include the tasks created in that same second.

4. The handler of the task type (`engine/tasks/taskHandlers.ts`) validates the game state and
   applies the changes, usually creating the next task (`START_*` → `FINISH_*` with
   `executeTaskAt = second + duration`).
5. `setTaskAsProcessed` stores `PROCESSED`, or `ERROR` with the `errorDetails` (the message of the
   thrown `GameEngineError`). If the task type has an `onError` handler (e.g. start fleets), it is
   executed to notify the player; an error there never prevents the task from being saved.

```
API ──creates──► START_FLEET (PENDING, executeTaskAt?)
                     │ engine: units in planet? fleet slots? explore rules?
                     ├── ERROR ──► onError: FLEET_ERROR_MESSAGE to the player
                     ▼
               Fleet (travelling) + FINISH_FLEET (executeTaskAt = arrival)
                     │ engine: exploration report, planet explored
                     ▼
               returning Fleet + FINISH_FLEET (isReturning)
                     │ engine: units back to the origin planet
                     ▼
                  fleet finished
```

### Handlers

| Task type                     | Handler                               | Parallel |
| ----------------------------- | ------------------------------------- | -------- |
| `NEW_PLAYER_TASK`             | `processCreateNewPlayerTask`          | no       |
| `START_RESEARCH_TASK`         | `processStartResearchTask`            | no       |
| `FINISH_RESEARCH_TASK`        | `processFinishResearchTask`           | yes      |
| `START_BUILD_UNITS_TASK_TYPE` | `processStartBuildUnitsTask`          | no       |
| `FINISH_BUILD_UNITS_TASK`     | `processFinishBuildUnitsTask`         | yes      |
| `START_FLEET_UNITS_TASK`      | `processStartFleetTask` (+ `onError`) | no       |
| `FINISH_FLEET_UNITS_TASK`     | `processFinishFleetTask`              | no\*     |

\* Defined as parallel, but the engine loop processes them sequentially.

### Validation responsibilities

| Layer  | Validates                                                                                                                                | Example error                              |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| API    | request shape (Joi), existence of universe/player/planets/units, fixed rules, `executeTaskAt` in the future, planet ownership for builds | 400 `invalid schedule`, 404 `invalid unit` |
| Engine | game state at execution time: resources, units in the planet, fleet slots, active builds, requirements, population/energy                | task `ERROR` `invalid units in the planet` |

The engine **always re-validates** everything: the task data can be stale (e.g. units copied in
the task) and must be checked against the database.

## Data model (MongoDB, Mongoose)

| Model         | Collection      | Notes                                                                  |
| ------------- | --------------- | ---------------------------------------------------------------------- |
| `Universe`    | universes       | `lastProcessedTime`, `isProcessingInProgress`                          |
| `Planet`      | planets         | coordinates, owner, resources, build lines (`unitBuild`), `exploredBy` |
| `Player`      | players         | user, race (ref), planets (refs), perks, researches (+ active, queue)  |
| `Race`        | races           | game content (refs to researches and units)                            |
| `Research`    | researches      | game content                                                           |
| `Unit`        | units           | game content                                                           |
| `PlayerUnits` | playerunits     | units of a player in a planet (`{ unit, amount }[]`)                   |
| `Fleet`       | fleets          | travelling units, from/to planet, arrival, `isReturning`, `isFinished` |
| `Task`        | tasks           | `data` is `Mixed` (typed by `TaskData<Type>`)                          |
| `Message`     | messages        | player inbox; `data` is `Mixed` (typed by `MessageData<Type>`)         |
| `Point`       | points          | points earned by researches and units                                  |
| `User`        | users (auth db) | auth microservice                                                      |

- Game content (races, researches, units, planets, universe) is created by the migrations in
  `game-engine/src/migrations` (migrate-mongo, executed when the engine container starts).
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
- Responses: `{ task }` for created tasks (201), `{ player }`, `{ planets }`, `{ messages,
unreadMessages }`...
- Players only see what they are allowed to see: `cleanPlanetFields` hides unexplored planets and
  the resources/build queues of planets of other players.

## Frontend

- `src/pages/game/*Page.tsx`: one page per section, rendered inside `GamePage` (layout + providers).
- `src/store/*Context.tsx`: React contexts (`PlayerContext`, `FleetContext`, `MessagesContext`,
  `ResearchContext`, `buildUnitsContext`, `TranslationContext`...). The player is reloaded with
  `loadPlayer()` after actions and when tasks finish (`waitTaskToStart`, `waitTaskToFinish`
  poll the task endpoint).
- `src/endpoints/`: axios calls (`Api.ts` singleton with the session token).
- `src/components/`: reusable components (cards, dialogs, labels...).
- Translations: `src/translations/{english,spanish}.json` and `useTranslations().translate(key,
...args)` (`{0}`, `{1}` placeholders).
- Game images: `public/` and `src/utils/getImage.ts` (name → image path, placeholder fallback).
