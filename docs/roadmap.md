# Roadmap

Where the project is going, so new features are designed with the final game in mind. The
README keeps the high level checklist; this document adds the **real status** (checked against
the code) and the **design direction** of every area.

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

| Item                                                               | Status |
| ------------------------------------------------------------------ | ------ |
| Select universe and race, player dashboard                         | ✅     |
| Universes, races, researches and units as code (migrations)        | ✅     |
| Pirates content (researches, troops, spaceships, defenses, heroes) | ✅     |
| Content of the other 6 races (researches and units)                | ⬜     |
| Special units and special heroes (`assets/units/specials` empty)   | ⬜     |
| Special planets                                                    | ⬜     |
| More galaxies depending on the number of players ❓                | ⬜     |
| Moons, deep space ❓                                               | ⬜     |

### Researches and units

| Item                                                                       | Status               |
| -------------------------------------------------------------------------- | -------------------- |
| Researches with levels, queue and bonuses                                  | ✅                   |
| Build troops, spaceships, defenses and heroes (queues, population, energy) | ✅                   |
| Points for researches and units (`Point` model)                            | 🟡 stored, not shown |
| Population of defenses ❓                                                  | ⬜                   |

### Fleets

All the fleets use the same task pair: `START_FLEET_UNITS_TASK` (departure, generic checks +
fleet type rules) and `FINISH_FLEET_UNITS_TASK` (arrival and return). New fleet types are new
values of `FleetTypes` with their own rules and arrival logic, not new task types.

| Fleet type                      | Status | Design notes                                                                                  |
| ------------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| Explore planet                  | ✅     | one probe, no resources, exploration report, planet explored                                  |
| Deploy units                    | ✅     | station ships and troops on explored planets, deliver resources and manage your own garrisons |
| Transport                       | ⬜     | resources/troops/star fighters to a planet, then return                                       |
| Collect resources               | ⬜     | triggers combat, collects after victory even with one side                                    |
| Colonize / planetary base       | ✅     | limited by the race `maxPlanetsAllowed` + `EXTRA_PLANETS_BONUS`                               |
| Attack                          | ⬜     | battle on arrival                                                                             |
| Conquer                         | ⬜     | see the planned conquest rules below                                                          |
| Counterattack                   | ⬜     | very short fleet (**1 minute**) against an attacker                                           |
| Pirate attack                   | ⬜     | attacks of the pirates (NPC or race mechanic, to be defined ❓)                               |
| Automated scout / expedition ❓ | ⬜     | not designed yet                                                                              |
| Invisible fleets                | ⬜     | optional activated special with a long cooldown, separate from unit detection                 |
| Intergalactic travel            | ⬜     | `INTERGALACTIC_TRAVEL_BONUS` and race `intergalacticTravelThreshold`                          |

### Conquest (planned)

Only a conquest fleet can take a planet from its owner. Like colonization, conquest requires
at least one troop aboard to control the surface. Ships alone cannot start the timer.
On arrival, the fleet deploys its
ships and starts a **24-hour** countdown. Only one conquest may be active on a planet.
Later conquest fleets arriving during that period become ordinary deployments and cannot
replace the claimant or reset the timer.

If all the conquering forces are destroyed at any point during the countdown, cancel the
conquest immediately. At expiry, ownership transfers to the initiating player only if troops
of that player's alliance remain on the planet. Otherwise the existing owner keeps it.
Colonization never triggers this mechanic.

### Battles

See the [planetary battle design](battles.md) for the proposed arrival phases, sides,
mission outcomes and recovery rules.

| Item                                                    | Status |
| ------------------------------------------------------- | ------ |
| Battle resolution                                       | ⬜     |
| Battle reports (new message type)                       | ⬜     |
| Capture units (`FLEET_CAPTURE_BONUS` and per ship type) | ⬜     |

Design direction: battles are resolved in the engine step of the arriving fleets
(`FINISH_FLEET_UNITS_TASK`, "process all battles here"), using the unit stats (attack, shield,
health), the attack/shield/hull bonuses and the unit flags (shield piercing, kamikaze, organic
regeneration, airborne...). After the battles of a second, the collect resources and conquest
logic is resolved. Losing units must update the perks of the units with a bonus.

[Battle observers](battles.md#battle-observers) receive the outcome when an exploration
probe arrives at the exact planet and second. Reports identify observers and their probes.
Combatants and observers see all units and active player bonuses regardless of detection.
The [round proposal](combat-rounds.md) covers orbital and ground defenses, turn 0, troop
landings, simultaneous fire, piercing, regeneration, draws and fighter balance.

Planned rules that involve battles:

- **Resource collection** triggers combat. A lone side wins immediately and collects.

- **Colonization**: the arrival of a colonization fleet triggers a battle against the units on
  the planet. Only one eligible claimant can settle. Its side must win and have surviving troops
  on the planet, including allied troops. A lone side wins before the first attack.
  Unsuccessful claimants return with their survivors.
- **Deployments never trigger battles**, and neither do fleet returns, which land as deployments.
  Both reinforce an existing fight before same-second departures. Recalculate outgoing
  capacity from survivors and leave overflow on the planet.
- Credit enemy ship destruction to the individual attacker in the existing `points`
  collection. See [destruction points](battles.md#destruction-points).
- The battle design proposes how to group garrisons and simultaneous arrivals. Round mechanics
  and the fate of stranded survivors remain open.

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
| Player tasks section (pending and scheduled tasks)                                            | ⬜                                                |
| Snackbars / notifications                                                                     | 🟡 local snackbars in the galaxy page             |
| [Incoming fleets](battles.md#incoming-fleets-and-visibility) for owners and stationed players | ⬜                                                |
| Battle reports                                                                                | ⬜                                                |
| Points / ranking section                                                                      | ⬜                                                |
| Favorite planets                                                                              | ⬜                                                |
| In game chat between players ❓                                                               | ⬜                                                |
| Game alerts (news, maintenance...)                                                            | ⬜                                                |
| Alliance                                                                                      | ⬜                                                |
| Battle calculator (page placeholder)                                                          | ⬜                                                |

### Translations

| Item                              | Status |
| --------------------------------- | ------ |
| English and Spanish               | ✅     |
| Galician, French, Italian, German | ⬜     |

### Infrastructure

| Item                                                  | Status                                         |
| ----------------------------------------------------- | ---------------------------------------------- |
| Unit tests (jest, vitest) and coverage (Coveralls)    | ✅                                             |
| Linter and tests GitHub actions                       | ✅                                             |
| Sonar                                                 | ⬜                                             |
| Test environments per pull request (Coolify previews) | 🟡 in progress (branch `preview-environments`) |
| First release: dev and prod environments              | ⬜                                             |
| CDN for images and assets                             | ⬜                                             |

## Design guidelines for the next features

- **Mechanics are tasks** processed by the engine; the API only validates the request (see
  `AGENTS.md`). Scheduling must work for every new action.
- **New fleet types** extend `FleetTypes`, `processStartFleetTask` and `processFinishFleetTask`;
  reuse the fleet helpers (`domain/fleets`) and the fleet errors.
- **Reports are messages** (`IMessage`): battle reports, conquest results, special activations...
  are new message types with snapshot data.
- **Bonuses drive the differences between races**: prefer a new bonus in `IBonus` +
  `computedBonus` over race specific code.
- **Content is data** (`assets` + migrations): new races, units and specials should need no new
  code unless they introduce a new mechanic.
