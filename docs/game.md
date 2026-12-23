# The game

Galactic Commander is a persistent, real time space strategy game played in the browser (in the
spirit of OGame). Every action takes time: researches, unit builds and fleets are processed by the
game engine when their time arrives, even if the player is offline.

> The values below are the current ones in the code (`packages/game-engine/src`). When a rule
> changes, update this document in the same pull request.

## Universe, galaxies and planets

- The game has **universes** (currently one: `alfa-universe`). A player joins a universe and
  plays there with a race.
- Each universe has `3 galaxies × 8 sectors × 10 systems × 12 planets` (2.880 planets), see
  `domain/types/IPlanet.ts`. Planet coordinates are written `galaxy:sector:system:planet` (`1:2:3:4`).
- Every planet has a **resource quality** (10% - 100%) and an amount of **resources** (one
  resource type for now, `metal`).
- A planet can be **explored** by a player (`exploredBy`). Unexplored planets are shown hidden in
  the galaxy view (no name, no data).
- Planets can be **special** (`isSpecial`, `specials`): not implemented yet. A special planet
  follows the same rules as any other planet (exploration, deployment, colonization, conquest).
  The only difference is that it grants special units, heroes or abilities to its owner.

## Players and races

- A new player chooses a **race** and gets a random free **principal planet** (100% resource
  quality and the race base resources, `10.000` by default).
- The player gets the race bonus as a **perk**. Perks are the bonuses of the player, from races,
  researches, units, planets and specials (`player.perks`).
- There are 7 races (`assets/races`). Only the **pirates** have researches and units today; the
  other races only have their base values and bonus:

| Race     | Tags                            | Fleet energy | Troops population | Planets allowed | Bonus / particularities                |
| -------- | ------------------------------- | ------------ | ----------------- | --------------- | -------------------------------------- |
| Pirates  | Aggressive, Raiders             | 100          | 10                | 4               | +20% fleet capture, +10% troops attack |
| Cyborgs  | Aggressive, Colonizer, Explorer | 100          | 10                | 6               | +3 simultaneous fleets                 |
| Elders   | Aggressive, Scientist           | 150          | 50                | 4               | +20% research speed                    |
| Fotox    | Aggressive, Colonizer           | 100          | 10                | 5               | +20% hull regeneration (organic ships) |
| Ghosts   | Aggressive, Stealth             | 150          | 50                | 4               | `STEALTH_FLEETS_BONUS` configured      |
| Humans   | Colonizer                       | 100          | 15                | 5               | none yet                               |
| Saurians | Aggressive, Stealth             | 100          | 15                | 4               | none yet                               |

- **Fleet energy** and **troops population** are the base values (level 0 of the energy and
  population researches). They limit the spaceships and troops the player can have and grow
  with those researches (`domain/units/calculateMaxEnergy.ts`,
  `domain/units/calculateMaxPopulation.ts`) and with the `FLEET_ENERGY_BONUS` /
  `TROOPS_POPULATION_BONUS` bonuses.
- **Planets allowed** is the maximum number of planets of the player (`maxPlanetsAllowed`, plus
  `EXTRA_PLANETS_BONUS`; the principal planet counts toward the limit).
- All the races start with `10.000` resources in the principal planet.

## Resources

- The planet selector lists the principal planet once and each owned colony. A remote
  garrison does not grant control. Selecting a planet changes the local balance, production
  quality, stationed units, build queues and default fleet origin. Switching planets leaves
  production running. The selection survives player data refreshes and falls back to the
  principal planet when the selected colony is lost.
- Each owned planet produces `1 resource/second × resource quality × RESOURCE_PRODUCTION_BONUS`
  (`domain/resources/calculateResourceProduction.ts`).
- The production is calculated lazily: when a task of the player is processed, the engine updates
  the resources of all the player planets until that second.
- Resources pay researches and units, and fleets can carry them (cargo).

## Bonuses

All the bonuses are defined in `domain/types/IBonus.ts` and combined by `domain/bonus/computedBonus.ts`:

- **Percentage** bonuses (`RESEARCH_BONUS`, `FLEET_SPEED_BONUS`...): base 100, every perk adds its
  value (a +20% bonus means `120`).
- **Numeric** bonuses (`MAX_FLEETS_ALLOWED_BONUS`, `EXTRA_PLANETS_BONUS`): base 0, values are added.
- **Activatable** bonuses (`STEALTH_FLEETS_BONUS`, `STEALTH_FLEETS_DETECTION_BONUS`...): true if
  any perk has it.

Researches and units with a bonus give it multiplied by the research level or by the amount of
units (`domain/bonus/upgradeBonus.ts`).

## Researches

- Each race has its own researches (`assets/researches`). Researching a level costs resources and
  time, both growing with the level (`domain/research/calculateResearchDuration.ts`,
  `domain/resources/calculateResearchResourceCost.ts`); `RESEARCH_BONUS` reduces the duration.
- Only one research at a time per player, with a **queue** of next researches.
  All research costs are paid from the principal planet, regardless of the selected colony.
- Some researches unlock units (unit requirements), give bonuses, or increase the troops
  population (`isTroopsPopulationResearch`) or the fleet energy (`isFleetEnergyResearch`).

## Units

Units are built on a planet and belong to the race (or are special units):

- Types: **troops** (`TROOP`), **spaceships** (`SPACESHIP`) and **defenses** (`DEFENSE`).
- Spaceship subtypes: `PROBE` (exploration), `STAR_FIGHTER`, `CRUISER`, `FRIGATE`, `DESTROYER`,
  `CARRIER`, `BATTLE_STATION`. Troop subtypes: `INFANTRY`, `MEDIC`.
- Stats: attack, shield, health, speed, cargo, star fighter capacity and troops capacity.
- Flags: hero (only one per player), invisible, organic, capturable, kamikaze, airborne, special,
  shield piercing.
- Limits: troops are limited by the **population** and spaceships by the **fleet energy** (both
  grow with researches and bonuses).
- Each planet has 3 build lines (troops, spaceships, defenses), each one with one active build and
  a queue. Building costs `resourceCost × amount` and takes
  `buildBaseTime × amount` reduced by the building bonuses.
- Units with a bonus give it to the player multiplied by the amount of units built (e.g. heroes).
- Finished researches and units give **points** to the player (`Point` model, not shown yet).

## Fleets

A fleet is a group of units (and optionally resources) that travels from a planet to another one.

- **Fleet slots**: a player can have `1 + MAX_FLEETS_ALLOWED_BONUS` active fleets. Returning
  fleets also use a slot.
- **Speed and duration**: the fleet moves at the speed of its slowest spaceship (star fighters
  carried by carriers do not count), increased by `FLEET_SPEED_BONUS`. The distance depends on the
  coordinates (`domain/fleets/getFleetDistance.ts`). A trip takes at least one second.
- A fleet needs at least one spaceship and cannot include defenses. Only non-fighter ships
  provide fighter berths and troop seats. The slowest fighters board first. Remaining fighters
  fly at their own speed and count toward the fleet minimum. Fighters can travel alone, but
  every zero-speed fighter needs a berth. Troop and cargo limits remain strict. Resource cargo
  includes each selected spaceship's cargo stat, including fighters.
- Fleets can be **scheduled** (`executeTaskAt`): the units, slots and resources are checked when
  the fleet departs, not when it is scheduled (scheduling does not reserve anything). If the fleet
  can not depart, the player receives a fleet error message.

Fleet types (`domain/types/IFleet.ts`):

| Fleet type                                       | Status      | Rules                                                                                                                                    |
| ------------------------------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Explore planet                                   | implemented | exactly **one probe**, no resources; creates an exploration report and the planet becomes explored by the player; then the probe returns |
| Deploy units                                     | implemented | one-way flight to an explored planet, including planets outside your colonies                                                            |
| Colonize                                         | implemented | a deployment fleet with at least one troop can settle an explored, unowned planet if a slot is available at arrival                      |
| [Attack](#attack)                                | implemented | fight at an explored planet and return with eligible loot                                                                                |
| Transport, conquer, pirate attack, counterattack | planned     | see the [roadmap](roadmap.md)                                                                                                            |

## Attack

Choose **Attack** in **Send fleet**. You must personally explore the destination first.
Send ships with empty holds. Ground troops are optional. You can attack a neutral,
enemy, allied or own planet from another planet. Attack never transfers ownership.

```mermaid
flowchart TD
    A[Send attack fleet to an explored planet] --> B[Arrive at the planet]
    B --> C[Resolve battle even without defenders]
    C --> D{Any survivors in this fleet?}
    D -->|No| I[End mission]
    D -->|Yes| K{Did their side win?}
    K -->|Draw or defeat| G[Return to origin]
    K -->|Victory| L{Own or allied planet?}
    L -->|Yes| G
    L -->|No| E[Calculate surviving cargo capacity]
    E --> F[Share available loot proportionally]
    F --> G
    G --> J[Land units and unload cargo]
```

A lone side wins immediately. A friendly destination still triggers combat, so your
fleet can fight alongside an ally without taking their resources. A destroyed fleet
gets no loot even when its allies win. If survivors cannot fly home, the usual
stranded return rules apply.

For example, two winning attack fleets with 100 and 300 cargo space share 200
resources by taking 50 and 150. If the planet holds 600, they take 100 and 300
and leave 200. See [battle settlement](battles.md#attack-and-loot).

## Colonization

Choose **Colonize** in **Send fleet** on an explored planet. The dialog shows the used and
available planet slots. The fleet must carry at least one troop to establish control of the
surface. Deployment cargo, fighter and troop limits apply. Survivors remain stationed on success.

No slot or planet is reserved. At arrival the engine checks the sender's exploration,
the current owner and the player's planet limit. Stationed units alone do not claim a planet.
The first successful arrival claims it, adds it to the player's colonies and starts production
at that instant. Units join the sender's garrison and cargo is added to the existing stock.
An occupied target sends the colonizer home intact. An unowned target triggers
one [battle](combat-rounds.md) per destination and second. All stationed units and
simultaneous arrivals fight except outbound exploration probes. A claim requires a
winning side with surviving troops and a surviving claimant. Other colonizers return
with survivors and cargo that still fit. Stranded units and excess cargo stay at the
destination. A destroyed fleet adds its entire resource cargo to the battle planet and
has no return leg. A second simultaneous colonization by the new owner returns home
with its surviving manifest because the planet is already occupied.

- **Resources**: the colonizer keeps the whole stock of the planet, both its natural resources
  and the resources that other players deposited there with their deployments.
- **Returns**: a returning fleet (failed colonization, exploration...) lands on the planet it
  departed from as a deployment, whoever owns that planet now. Its units join the sender's
  garrison there and its cargo is added to the planet's stock, even if another player colonized
  the planet in the meantime. Deployments, including these returns, never trigger battles.
- A planet under conquest always has an owner, so it can not be colonized.

## Sending a fleet

In Galaxies, each planet card offers **Quick exploration** above **Send fleet**.
Quick exploration sends one probe from the selected colony. **Send fleet** uses that colony
as the initial origin. Both planet rows include the home planet, every colony, and
any other planet with stationed units. The destination row excludes the origin.
Changing the origin clears the manifest and cargo. Selecting the destination as
the new origin swaps the two planets. Manual coordinates also show a target preview.

An unexplored destination only allows one probe from a colony. On explored planets,
click ship and troop images to build a fleet. Each selection starts at one. Edit the
quantity below each selected card or click the image again to remove it.
**Select all units** includes every mobile unit at the origin. **Max** fills one
unit type or loads the smaller of the available stock and fleet cargo limit.
If troops exceed the available seats, reduce their count before sending.
Review the route, travel time, unit breakdown and resource total before departure. Counts,
cargo capacity and passenger limits update together. Pick an available mission and
optionally schedule departure. Planned missions remain disabled.
One probe from a colony with no cargo can explore. On an explored destination, choose
**Deploy** to leave that probe there instead. Mixed fleets and remote garrisons can deploy, attack or colonize. The dialog shows the available
units, fighter berths, troop seats, cargo limit and flight duration. The cargo limit includes the player's
`FLEET_CARGO_BONUS` and is rounded down to whole resources.

- For deployment, the sender must have explored the destination. Another player's exploration does not count.
- Ships and troops remain under the sender's command on arrival. They join that player's
  existing garrison. A deployment alone never triggers combat. If a
  colonization arrives at the same second, only survivors join the garrison.
- Resources are delivered to the planet, including when another player owns it. You can load
  resources at your colonies and at explored, uninhabited planets where you have ships.
  The entire local balance is shared, including resources deposited by other players.
  A new deployment can take up to the smaller of the remaining balance and fleet capacity.
  If another player owns the origin at departure, your ships can only leave empty of resources.
- Galaxies lists your units outside your colonies across all systems. Click their coordinates
  to locate them. **Move units** opens the same dialog with the garrison as origin and
  the home planet as destination. Edit the destination coordinates to send the selection
  elsewhere. Changing the destination keeps the selection and cargo.

## Exploration reports

When an explore fleet arrives, the player receives an **exploration report** (a message) with a
snapshot of the planet at that moment: name, coordinates, owner and race, resources, resource
quality, special flags and the units in the planet grouped by player.

- **Invisible units** are shown as _unknown units_: the report says that they exist but not which
  unit or how many. With `STEALTH_FLEETS_DETECTION_BONUS` they are fully visible.
- The owner of the explored planet is not notified by the exploration report.

The [observer rules](battles.md#battle-observers) cover battle reports.
[Incoming fleet visibility](battles.md#incoming-fleets-and-visibility) is planned. Whole-fleet
stealth remains an optional special, separate from invisible units.

## Alliances

Players without an alliance can create one with a unique name (2–40 characters,
ASCII letters, digits, spaces, hyphens and underscores, case insensitive). The founder can invite players by username, confirm removals,
upload or remove a cover, and edit the description. The editor supports line
breaks, **bold** and _italics_ with a safe text preview. Choose a PNG, JPEG or
WebP up to 2 MiB. The browser resizes it to a PNG up to 960 × 360 pixels.

Members see the roster ordered by total research, construction and battle
points, with ties sorted by username. Members may leave at any time. The
founder must be alone to disband. Disbanding cancels outstanding invitations.

Invitations go to the recipient's inbox, even while in a different alliance.
Each is valid for 24 simulated hours from delivery. Leave the current alliance first to
accept. Deleting the message discards the invitation. Expired and accepted
messages cannot be reused. Only one active invitation per alliance and player
is allowed.

Allies share a side when combat starts. They keep separate inventories, bonuses,
scores and report access. Surviving allied troops can secure the surface for a
winning colonizer. Only one eligible colony claim succeeds per planet.

## Messages

The player inbox (`Message` model) contains:

- `ALLIANCE_INVITATION` carries a personal, single-use invitation.
- `EXPLORATION_REPORT_MESSAGE` carries exploration reports.
- `BATTLE_REPORT_MESSAGE` records the participants, observers, effective stats, bonuses,
  kills, points, survivors, round summaries and any successful claim.
- `FLEET_ERROR_MESSAGE`: a fleet could not depart or a colonization failed on arrival, with the reason.

Messages can be read and deleted. The frontend shows the unread count in the navigation bar.

## Battle simulator

Open the battle simulator in the game navigation. Add players to the defending side
or to numbered attacking sides. Each side fights all other sides. Attacking troops
land automatically. Only defenders can field orbital and ground defenses, including
custom ones. Choose a race and select troop or ship cards, then set quantities.
Each player can include one copy of each hero. Total bonuses combine race, selected
units and optional manual bonuses. Changing race clears catalog selections and keeps
custom units and manual bonuses. A new simulation uses a fresh seed.
Choose a local history entry to restore its inputs and exact outcome. The browser
retains the ten most recent simulations per universe and username. Clearing history
does not delete real battle messages. See the [implementation notes](combat-implementation.md).

## Not implemented yet

Conquest, special planets and specials,
ranking/points page, the scheduling UI for researches and units, and the content of the races
other than pirates. See the [roadmap](roadmap.md).
