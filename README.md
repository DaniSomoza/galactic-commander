# Galactic Commander Game

[![Coverage Status](https://coveralls.io/repos/github/DaniSomoza/galactic-commander/badge.svg?branch=main)](https://coveralls.io/github/DaniSomoza/galactic-commander?branch=main)

Galactic Commander is a persistent multiplayer space strategy game for the browser. Players choose a
race, research technologies, build units, explore and conquer planets, and fight in real time, even
while they are offline.

It is a TypeScript monorepo with four packages:

| Package                          | What it is                                          |
| -------------------------------- | --------------------------------------------------- |
| `packages/game-engine`           | Game rules and the engine that processes every task |
| `packages/game-api-microservice` | REST API of the game                                |
| `packages/auth-microservice`     | REST API of the accounts                            |
| `packages/frontend`              | Web client (React)                                  |

## Documentation

- Game rules and concepts: [docs/game.md](docs/game.md)
- Architecture: [docs/architecture.md](docs/architecture.md)
- Development guide (setup, testing and recipes): [docs/development.md](docs/development.md)
- Known issues and technical debt: [docs/tech-debt.md](docs/tech-debt.md)
- Plan of the first alpha: [docs/alpha.md](docs/alpha.md)
- Roadmap with the current status and design direction: [docs/roadmap.md](docs/roadmap.md)
- Production server, from the purchase to the updates: [docs/deployment.md](docs/deployment.md)
- Security rules and checklist for every feature: [docs/security.md](docs/security.md)
- Instructions for AI coding agents: [AGENTS.md](AGENTS.md)

## Run the project locally

### Requisites

Docker with Docker Compose. To run the tests or develop without containers you also need Node.js
24.10 or later (see `.nvmrc`) and Yarn 1.

### Start the game

Create the `.env` file from the example:

```bash
cp .env.example .env
```

New accounts are activated with a link sent by email. Set `EMAIL_USERNAME` and `EMAIL_PASSWORD` with a
Gmail account to receive it.

Build and start the containers:

```bash
docker-compose build
```

```bash
docker-compose up
```

With the example values, the game is at <http://localhost:3000>.

### Develop

```bash
yarn install
```

```bash
yarn build
```

The [development guide](docs/development.md) explains how to work on each package.

### Tests

```bash
yarn test
```

```bash
yarn lint:check
```

```bash
yarn coverage
```

## Roadmap

The next goal is the **alpha 0.0.1**, a first version to test the game dynamics with a few players.
The plan, the order and the details of every feature are in [docs/alpha.md](docs/alpha.md).

**Playable today**, with the pirates:

- [x] Accounts: register, activation by email and login
- [x] Researches and units, with queues, requirements, bonuses and heroes
- [x] Fleets: explore, deploy, transport, attack, colonize and conquer, now or at a chosen time
- [x] Battles with several sides, loot, reports and a simulator
- [x] Alliances, incoming fleets and messages
- [x] English and Spanish

**Alpha 0.0.1**, in this order:

- [x] [Cancel researches and builds](docs/game.md#cancelling-researches-and-builds)
- [x] [Recall fleets](docs/game.md#recalling-a-fleet)
- [x] [Abandon planets](docs/game.md#abandoning-a-planet)
- [x] [Initial garrisons](docs/game.md#initial-garrisons)
- [x] [Special planets](docs/game.md#special-planets)
- [x] [Planets section](docs/game.md#planets-section)
- [x] [Automatic exploration](docs/game.md#automatic-exploration)
- [ ] [Content of humans, cyborgs, fotox and ghosts](docs/alpha/08-races-content.md)
- [ ] Production environment and first release. [Prepared](docs/deployment.md), not deployed yet

The status of every area and the ideas for later versions are in [docs/roadmap.md](docs/roadmap.md).
