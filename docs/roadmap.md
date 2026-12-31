# Roadmap

Where the project is going, so new features are designed with the final game in mind. This
document has the **real status** (checked against the code on 2026-12-31) and the **design
direction** of every area. The version 0.0.1 is in production, with real players, since 2026-12-30. Its plan
and the next version are in [alpha.md](alpha.md).

> Priorities are decided by the project owner. Do not start a roadmap item that was not requested:
> use this document to design the requested feature so it fits the next ones (e.g. a new fleet
> type should leave room for battles).

Legend: ✅ done · 🟡 partial · ⬜ not started · ❓ idea to be confirmed

## Final vision

A persistent multiplayer space strategy game where every race plays differently (its own
researches, units, heroes and bonuses), players expand by exploring and conquering planets
(some of them special, with unique bonuses), fight in battles where units can be captured, and
activate specials (temporary powers with cooldowns) at the right moment. Everything runs as
scheduled tasks processed by the game engine, so players can plan their moves ahead of time.

## Status by area

### Authentication

| Item                                                   | Status |
| ------------------------------------------------------ | ------ |
| Register, email activation, login (JWT)                | ✅     |
| Auto refresh session token                             | ⬜     |
| Change/forgot password, delete user, change email/data | ⬜     |

### Players and game content

| Item                                                               | Status                                                     |
| ------------------------------------------------------------------ | ---------------------------------------------------------- |
| Select a race, player dashboard                                    | ✅                                                         |
| Races, researches and units as code (migrations)                   | ✅                                                         |
| Pirates content (researches, troops, spaceships, defenses, heroes) | ✅                                                         |
| Content of humans, cyborgs, fotox and ghosts                       | 🟡 some images pending: [alpha](alpha/08-races-content.md) |
| Content of saurians and elders (after the alpha, disabled today)   | ⬜                                                         |
| Special planets with their units and heroes (31)                   | 🟡 15 images pending: [catalog](special-planets.md)        |
| Initial neutral garrisons                                          | ✅ [game rules](game.md#initial-garrisons)                 |
| Abandon planets                                                    | ✅ [game rules](game.md#abandoning-a-planet)               |
| More galaxies depending on the number of players ❓                | ⬜                                                         |
| Moons, deep space ❓                                               | ⬜                                                         |

### Researches and units

| Item                                                                       | Status                              |
| -------------------------------------------------------------------------- | ----------------------------------- |
| Researches with levels, queue and bonuses                                  | ✅                                  |
| Build troops, spaceships, defenses and heroes (queues, population, energy) | ✅                                  |
| Points for researches, units and battles (`Point` model)                   | ✅ in the ranking and the alliances |
| Cancel researches and builds                                               | ✅                                  |
| Population of defenses ❓                                                  | ⬜                                  |

### Fleets

All the fleets use the same task pair: `START_FLEET_UNITS_TASK` (departure, generic checks +
fleet type rules) and `FINISH_FLEET_UNITS_TASK` (arrival and return). New fleet types are new
values of `FleetTypes` with their own rules and arrival logic, not new task types.

[Flight slots](game.md#fleets) limit simultaneous travel, including returns and
one-second local missions. Every departure needs a free slot, even a full orbit
trying to escape. Players may maintain one merged orbit on each of any number
of planets. Surface units and parked fleets use no slots.

| Fleet type                | Status | Design notes                                                                  |
| ------------------------- | ------ | ----------------------------------------------------------------------------- |
| Explore planet            | ✅     | one probe, no resources, exploration report, planet explored                  |
| Deploy units              | ✅     | land at home or station in orbit with cargo                                   |
| Transport resources       | ✅     | deposit cargo and return                                                      |
| Colonize / planetary base | ✅     | limited by the race `maxPlanetsAllowed` + `EXTRA_PLANETS_BONUS`               |
| Attack                    | ✅     | [Combat and proportional loot](game.md#attack)                                |
| Conquer                   | ✅     | [24-hour countdown and final battle](game.md#conquest)                        |
| Counterattack             | ⬜     | very short fleet (**1 minute**) against an attacker                           |
| Pirate attack             | ⬜     | attacks of the pirates (NPC or race mechanic, to be defined ❓)               |
| Automatic exploration     | ✅     | [game rules](game.md#automatic-exploration)                                   |
| Recall an outbound fleet  | ✅     | [game rules](game.md#recalling-a-fleet)                                       |
| Invisible fleets          | ⬜     | optional activated special with a long cooldown, separate from unit detection |
| Intergalactic travel      | ⬜     | `INTERGALACTIC_TRAVEL_BONUS` and race `intergalacticTravelThreshold`          |

### Conquest

Implemented with the rules in [Conquest](game.md#conquest). [Abandoning a planet](game.md#abandoning-a-planet)
lets a player at the planet limit free a slot before a conquest ends.

### Battles

See the [planetary battle design](battles.md) for the arrival phases, sides,
mission outcomes and recovery rules.

| Item                              | Status |
| --------------------------------- | ------ |
| Battle resolution                 | ✅     |
| Battle reports (new message type) | ✅     |
| [Capture ships](#capture-ships)   | ✅     |

Each simulation second, `processArrivals` groups valid flights by destination.
It resolves all encounters before applying losses, deposits, loot and mission
outcomes. See [battle settlement](battles.md#surface-control-and-settlement).

[Battle observers](battles.md#battle-observers) receive the outcome when an exploration
probe arrives at the exact planet and second. Reports identify observers and their probes.
Combatants and observers see all units and active player bonuses regardless of detection.
The [round proposal](combat-rounds.md) covers orbital and ground defenses, turn 0, troop
landings, simultaneous fire, piercing, regeneration, draws and fighter balance.

Rules that involve battles:

- **Attack** triggers combat even without defenders. Eligible survivors share loot by capacity.

- **Colonization**: the arrival of a colonization fleet triggers a battle against the units on
  the planet. Only one eligible claimant can settle. Its side must win and have surviving troops
  on the planet, including allied troops. A lone side wins before the first attack.
  Unsuccessful claimants return with their survivors.
- **Deployments never trigger battles**, and neither do fleet returns, which land as deployments.
  Both reinforce an existing fight before same-second departures. Recalculate outgoing
  capacity from survivors and leave overflow on the planet.
- Credit enemy unit destruction to the individual attacker in the existing `points`
  collection. See [destruction points](battles.md#destruction-points).
- See [implemented rules and limits](combat-implementation.md) for the current mission set.

### Capture ships

Players with `FLEET_CAPTURE_BONUS` keep a part of the enemy ships that they destroy: +20% for the pirates and +10%
more with each of three of their heroes. See the [rules](battles.md#ship-capture).

### Specials

| Item                                                  | Status |
| ----------------------------------------------------- | ------ |
| Race specials                                         | ⬜     |
| Hero specials (whole-fleet stealth remains optional)  | ⬜     |
| Temporary invisible-unit detection for selected races | ⬜     |
| Planet specials                                       | ⬜     |

Design direction: specials are activatable bonuses with a duration and a cooldown, activated by
the player (new task types to activate and to restore them).

### Frontend and player experience

| Item                                                                                          | Status                                            |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Messages inbox, exploration reports, fleet error messages                                     | ✅                                                |
| Schedule tasks                                                                                | 🟡 fleets only (researches and units: UI pending) |
| Fleets section, and planets of the player always in sight                                     | ✅                                                |
| Units in order of unlock, and side menu with a button in the small screens                    | ✅                                                |
| Player tasks section ([Logs](game.md#logs)): see the tasks, cancel scheduled orders           | 🟡 cancel pending                                 |
| Planets section                                                                               | ✅ [rules](game.md#planets-section)               |
| Dashboard page                                                                                | 🟡 only the bonuses and the fleets                |
| Resources and specials pages                                                                  | ⬜ not in the menu                                |
| Settings page                                                                                 | ✅                                                |
| Session, open registration, email activation and login                                        | ✅ [alpha](alpha/10-session-and-registration.md)  |
| Snackbars / notifications                                                                     | 🟡 local snackbars in the galaxy page             |
| [Incoming fleets](battles.md#incoming-fleets-and-visibility) for owners and stationed players | ✅                                                |
| Battle reports                                                                                | ✅                                                |
| Points / ranking section                                                                      | ✅ [alpha](alpha/12-ranking.md)                   |
| Favorite planets                                                                              | ⬜                                                |
| In game chat between players ❓                                                               | ⬜                                                |
| Game alerts (news, maintenance...)                                                            | ⬜                                                |
| Alliance                                                                                      | ✅                                                |
| Battle simulator with custom units and local history                                          | ✅                                                |

### Translations

| Item                              | Status |
| --------------------------------- | ------ |
| English and Spanish               | ✅     |
| Galician, French, Italian, German | ⬜     |

### Infrastructure

| Item                                                  | Status                                           |
| ----------------------------------------------------- | ------------------------------------------------ |
| Unit tests (jest, vitest) and coverage (Coveralls)    | ✅                                               |
| Linter and tests GitHub actions                       | ✅                                               |
| Sonar                                                 | ⬜                                               |
| Test environments per pull request (Coolify previews) | ⬜ nothing in the repository yet                 |
| First release: production environment                 | ✅ [v0.0.1](deployment.md), on 2026-12-30        |
| Engine diagnostics and server status                  | ✅ [alpha](alpha/11-engine-status.md)            |
| Stop and start the server                             | ⬜ [after 0.0.1](alpha/14-server-maintenance.md) |
| CDN for images and assets                             | ⬜                                               |

## Design guidelines for the next features

- **Mechanics are tasks** processed by the engine; the API only validates the request (see
  `AGENTS.md`). Scheduling must work for every new action.
- **New fleet types** follow the [fleet recipe](development.md#new-fleet-type).
  Keep journey data on the fleet. `processArrivals` coordinates the batch and
  `settleArrival` in `fleetArrival.ts` applies each mission's outcome.
- **Reports are messages** (`IMessage`): battle reports, conquest results, special activations...
  are new message types with snapshot data.
- **Bonuses drive the differences between races**: prefer a new bonus in `IBonus` +
  `computedBonus` over race specific code.
- **Content is data** — Update the assets and add a [migration](development.md#migrations), because there are
  real players. Only new mechanics should require new code.
