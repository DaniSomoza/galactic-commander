# The game

Galactic Commander is a persistent, real time space strategy game played in the browser (in the
spirit of OGame). Every action takes time: researches, unit builds and fleets are processed by the
game engine when their time arrives, even if the player is offline.

> The values below are the current ones in the code (`packages/game-engine/src`). When a rule
> changes, update this document in the same pull request.

## Galaxies and planets

- Each deployment hosts one game. Each account chooses a race and has one player.
- The map has `3 galaxies × 8 sectors × 10 systems × 12 planets` (2.880 planets), see
  `domain/types/IPlanet.ts`. Planet coordinates are written `galaxy:sector:system:planet` (`1:2:3:4`).
- Every planet has a **resource quality** (10% - 100%, and more on the [special planets](#special-planets)) and an amount of **resources** (one
  resource type for now, `metal`).
- A planet can be **explored** by a player (`exploredBy`). Unexplored planets are shown hidden in
  the galaxy view (no name, no data).
- A few planets are [special](#special-planets) and give unique units and heroes to their owner.

### Planets section

It lists the planets explored by the player, by coordinates and in pages of 12. An unexplored planet
is never listed or counted.

| Tab     | Planets                                                                                 |
| ------- | --------------------------------------------------------------------------------------- |
| Own     | the principal planet and the colonies, with a button to [abandon](#abandoning-a-planet) |
| Allied  | owned by another member of the [alliance](#alliances)                                   |
| Enemy   | owned by any other player                                                               |
| Neutral | without an owner                                                                        |
| Special | all the [special planets](#special-planets), which are also in the tab of their owner   |

Each planet has the same buttons and conquests as in the galaxy view, and also shows its owner and
their alliance. The owner is the current one, not the one at the time of the exploration.

### Initial garrisons

Some neutral planets are defended by independent units. They are created once, with the universe,
and never come back.

- Planets below 50% of resource quality are empty.
- The others have between 30 and 200 troops, and between 30 and 50 fighters. The maximum grows with the
  quality, and the amount is random up to it (`domain/planets/generateGarrison.ts`). A rich planet
  probably has more units than a poor one, but not always.

| Quality | Troops   | Fighters |
| ------- | -------- | -------- |
| 50%     | 30       | 30       |
| 60%     | 30 - 64  | 30 - 34  |
| 75%     | 30 - 115 | 30 - 40  |
| 90%     | 30 - 166 | 30 - 46  |
| 100%    | 30 - 200 | 30 - 50  |

A quality above 100% only means more production: the garrison is the one of a planet of 100%.

| Unit                 | Type    | Attack | Shield | Health | Points | Energy |
| -------------------- | ------- | ------ | ------ | ------ | ------ | ------ |
| Militia              | Troop   | 5      | 0      | 10     | 15     | –      |
| Colonial Guard       | Troop   | 10     | 0      | 15     | 30     | –      |
| Mercenary            | Troop   | 15     | 0      | 20     | 60     | –      |
| Patrol Fighter       | Fighter | 40     | 0      | 120    | 60     | 30     |
| Colonial Interceptor | Fighter | 80     | 10     | 200    | 120    | 55     |

The fighters can be [captured](battles.md#ship-capture), and then use the fleet energy of the table. The troops cannot.

The weakest types are the most common. No race can build these units.

They must be defeated to colonize, conquer or loot the planet, and they control its surface, so their troops
fire from the first round. They never leave or start a battle. Exploration reports show them as
`NPC #1`. The garrison of the planet given to a new player is removed.

### Planet names

Each normal planet has a random name, made of a start and an ending (`Hydropolisia`, `Novalis`...). Two
planets never share a name, and it is the same in every language. The coordinates identify a planet.

### Special planets

A special planet follows the rules of any other planet (exploration, colonization, conquest,
abandoning), and it also lets its owner build units that no race has. There are 31, from famous science
fiction universes. The [catalog](special-planets.md) has all their units and values.

- **Place:** random and secret, decided when the universe is created. A player discovers it by
  exploring it. It is never a principal planet.
- **Production:** 200% of resource quality, unless its content sets another one (`resourceQuality` in
  `assets/planets/specialPlanets.ts`). Only **Arrakis** does: 300%, like three planets of 100%. It produces 3 resources per
  second, 10.800 per hour and 259.200 per day, before the bonuses of its owner.
- The quality belongs to the planet. It does not change with the owner and gives nothing to the other planets of the player. The
  normal rules apply: a neutral planet produces without bonuses, and the ones of an owner only count while they own it.
- **Start:** the initial resources (100 - 10.000) and the [initial garrison](#initial-garrisons) are always those of a planet of
  100%.
- **Building:** only the owner, only on that planet, and without researches. The units use
  population and energy like the others. Allies do not share them.
- **Bonus:** the planet itself gives none. It comes from its heroes, while the player has them. Not every planet has a hero.
- **Losing the planet**, by conquest or by abandoning it, removes its hero and the bonus of the hero
  at once, on any surface, orbit or flight. The other units already built are kept. A flight
  without its hero continues as planned.
- **Hero ships** (Babylon 5 and the Millennium Falcon) also carry others. If one is lost in the middle of a flight, the
  fighters continue alone, and the troops and resources that no longer fit are lost. Without any ship left, the
  whole fleet is lost. The time of arrival does not change. In orbit, what no longer fits goes down to that planet.
  The bonus of a unit lost this way disappears too, and the bonus of a unit that goes down to a planet stays.
- **Bonus of cargo** (`FLEET_CARGO_BONUS`): if the player loses it, no fleet drops anything at that moment. See
  [cargo above the limit](#cargo-above-the-limit).
- A hero that defends the planet in the final battle fights first and then disappears.
- If the hero was the only unit of a conquest on another planet, that conquest fails.
- Nothing is removed if the player is left above a limit. To get the hero back, the player must recover the
  planet and pay for it again. The new owner can build it at once.

Special planets show the star of the heroes and a description. Each one has its own image.

## Players and races

- A new player chooses a **race** and gets a random free **principal planet** (100% resource
  quality and the race base resources, `25.000` by default).
- The player gets the race bonus as a **perk**. Perks are the bonuses of the player, from races,
  researches, units, planets and specials (`player.perks`).
- There are 7 races (`assets/races`). **Pirates**, **humans**, **cyborgs**, **fotox** and **ghosts** have their own researches,
  units and heroes ([list and values](alpha/08-races-content.md#content-of-each-race)). **Saurians** and **elders** are not in the
  alpha: the race selector shows them disabled and the API rejects them (`isAvailable: false`):

| Race     | Tags                            | Fleet energy | Troops population | Planets allowed | Bonus / particularities                   |
| -------- | ------------------------------- | ------------ | ----------------- | --------------- | ----------------------------------------- |
| Pirates  | Aggressive, Raiders             | 1.000        | 40                | 4               | +20% fleet capture, +10% troops attack    |
| Cyborgs  | Aggressive, Colonizer, Explorer | 1.000        | 80                | 6               | +3 simultaneous fleets                    |
| Elders   | Aggressive, Scientist           | 1.500        | 200               | 4               | +20% research speed                       |
| Fotox    | Aggressive, Colonizer           | 1.000        | 40                | 5               | +10% hull regeneration (organic ships)    |
| Ghosts   | Aggressive, Stealth             | 1.100        | 60                | 4               | `STEALTH_FLEETS_BONUS` configured         |
| Humans   | Colonizer                       | 1.000        | 60                | 5               | +2 simultaneous fleets, +10% ship shields |
| Saurians | Aggressive, Stealth             | 1.000        | 60                | 4               | none yet                                  |

- **Fleet energy** and **troops population** are the base values (level 0 of the energy and
  population researches). They limit the spaceships and troops the player can have and grow
  with those researches (`domain/units/calculateMaxEnergy.ts`,
  `domain/units/calculateMaxPopulation.ts`) and with the `FLEET_ENERGY_BONUS` /
  `TROOPS_POPULATION_BONUS` bonuses.
- With a base of 1.000, the energy at each level of the research is:

  | Level  | 0     | 1     | 2      | 3      | 4      | 5      | 6      | 7       | 8       | 9       | 10      |
  | ------ | ----- | ----- | ------ | ------ | ------ | ------ | ------ | ------- | ------- | ------- | ------- |
  | Energy | 1.000 | 4.000 | 10.000 | 20.000 | 35.000 | 56.000 | 84.000 | 120.000 | 165.000 | 220.000 | 286.000 |

  The other bases grow in the same proportion. The percentage bonuses apply to the result: 56.000 with +10% is 61.600.

- **Planets allowed** is the maximum number of planets of the player (`maxPlanetsAllowed`, plus
  `EXTRA_PLANETS_BONUS`; the principal planet counts toward the limit).
- All the races start with `25.000` resources in the principal planet.

## Resources

- The planets of the player are always on the right of the screen (over the page in a narrow one), the principal
  one first. Each one shows a small image of the troop, spaceship and defense that it is building. Pressing one
  selects it. A remote garrison does not grant control. Selecting a planet changes the local balance, production
  quality, stationed units, build queues and default fleet origin. Switching planets leaves
  production running. The selection survives player data refreshes and falls back to the
  principal planet when the selected colony is lost.
- Every planet produces `1 resource/second × resource quality × RESOURCE_PRODUCTION_BONUS`
  (`domain/resources/calculateResourceProduction.ts`), without a maximum stock. The bonus is the one of
  the owner. A neutral planet has none: one of 50% produces 1,800 resources per hour.
- The production is calculated lazily: when a task of the player is processed, the engine updates
  the resources of all the player planets until that second. A neutral planet is updated just before a
  battle, a colonization or the end of a conquest there. So the loot includes everything produced until that second, and the
  planet continues producing after it. Exploration reports also include it.
- When a planet changes owner, each period counts with the bonuses of its owner. The stock stays.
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
- Only one research at a time per player, with a **queue** of next researches. When a research of the
  queue cannot start (not enough resources), it is rejected and the next one is tried in the same
  second. The rejected ones do not wait or return to the queue, and each one is in the task log.
  All research costs are paid from the principal planet, regardless of the selected colony.
- Some researches unlock units (unit requirements), give bonuses, or increase the troops
  population (`isTroopsPopulationResearch`) or the fleet energy (`isFleetEnergyResearch`).

## Units

Units are built on a planet and belong to the race (or are special units):

- Types: **troops** (`TROOP`), **spaceships** (`SPACESHIP`) and **defenses** (`DEFENSE`).
- Spaceship subtypes: `PROBE` (exploration), `STAR_FIGHTER`, `CRUISER`, `FRIGATE`, `DESTROYER`,
  `CARRIER`, `BATTLE_STATION`. Troop subtypes: `INFANTRY`, `MEDIC`.
- Stats: attack, shield, health, speed, cargo, star fighter capacity and troops capacity.
- Flags: hero (only one per player), invisible, organic, [capturable](battles.md#ship-capture), kamikaze, airborne, special,
  shield piercing.
- Limits: troops are limited by the **population** and spaceships by the **fleet energy** (both
  grow with researches and bonuses).
- Each planet has 3 build lines (troops, spaceships, defenses), each one with one active build and
  a queue. Building costs `resourceCost × amount` and takes
  `buildBaseTime × amount` reduced by the building bonuses. The items that cannot be built are
  rejected like in the queue of researches.
- The lists of troops, spaceships and defenses show the units that can be built on the planet and, after
  them, the other units of the player on its surface (captured, or brought from a special planet). These
  have no requirements or build buttons. The units that the player already unlocked are the first ones. In each
  group, the units that need more research levels go before.
- Units with a bonus give it to the player multiplied by the amount of units built (e.g. heroes).
- Finished researches and units give **points** to the player (`Point` model), see the [ranking](#ranking).

## Cancelling researches and builds

The player can cancel the active research and the active build of each line. It is immediate and
cannot be scheduled. Queued items are not paid yet, so they are removed without a penalty.

- The refund loses 10% and then decreases with the time that has passed:
  `cost × 0.9 × remaining time / total time`, rounded down
  (`domain/resources/calculateCancelRefund.ts`). For a cost of 1,000, it is 900 at the start and
  450 halfway.
- It returns to the planet that paid: the principal planet for researches, and the planet of the
  build for units. It is available before the next item of the queue starts in that same second.
- An order received when the work is already due is rejected and the work is completed, even if the
  engine is late. An order received before is valid even if it runs later.
- Cancelled work gives no points, levels or units. A cancelled hero can be built again.
- Losing a planet is not a cancellation: its [active builds](#conquest) return their full cost to it.

## Fleets

A fleet travels or waits in orbit. Three inventories can coexist at a planet.

| Inventory | Contents                                                          | Fleet slots |
| --------- | ----------------------------------------------------------------- | ----------- |
| Surface   | The owner's units and other players' stranded troops and fighters | None        |
| Orbit     | A visiting player's ships, passengers and cargo                   | None        |
| Stock     | Planet resources available for spending or looting                | None        |

Production, construction and research use only stock. Orbital cargo stays aboard until
unloaded, carried away or dropped by ships that lose capacity. See [battle settlement](battles.md#surface-control-and-settlement).

- **Fleet slots**: a player can have `1 + MAX_FLEETS_ALLOWED_BONUS` flights at once.
  Outbound trips, returns and one-second local missions occupy a slot while travelling.
  Surface units and parked fleets use none. You can station fleets on any number of
  planets, with one merged orbit per player on each. Every departure requires a free
  slot. When all slots are busy, even a whole orbit must wait and cannot flee an attack.
- **Speed and duration**: the fleet moves at the speed of its slowest spaceship (star fighters
  carried by carriers do not count), increased by `FLEET_SPEED_BONUS`. The distance depends on the
  coordinates (`domain/fleets/getFleetDistance.ts`). A trip takes at least one second.
- A fleet needs at least one spaceship and cannot include defenses. Only non-fighter ships
  provide fighter berths and troop seats. The slowest fighters board first. Remaining fighters
  fly at their own speed and count toward the fleet minimum. Mobile fighters can launch independently
  from any planet. Only zero-speed fighters require a berth. Troop and cargo limits remain strict. Resource cargo
  includes each selected spaceship's cargo stat, including fighters.
- Fleets can be **scheduled** (`executeTaskAt`): the units, slots and resources are checked when
  the fleet departs, not when it is scheduled (scheduling does not reserve anything). If the fleet
  can not depart, the player receives a fleet error message.

Fleet types (`domain/types/IFleet.ts`):

| Fleet type                   | Status      | Rules                                                                                                                                         |
| ---------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Explore planet               | implemented | exactly **one probe**, no resources; the planet becomes explored by the player and the probe returns; see the [reports](#exploration-reports) |
| Deploy units                 | implemented | one-way flight to an explored planet, including planets outside your colonies                                                                 |
| Colonize                     | implemented | a deployment fleet with at least one troop can settle an explored, unowned planet if a slot is available at arrival                           |
| [Attack](#attack)            | implemented | fight at an explored planet and return with eligible loot                                                                                     |
| Transport resources          | implemented | deposit a specified amount and return with the remainder                                                                                      |
| [Conquer](#conquest)         | implemented | deploy at an explored planet and take it after 24 hours, with troops at the end                                                               |
| Pirate attack, counterattack | planned     | see the [roadmap](roadmap.md)                                                                                                                 |

## Attack

Choose **Attack** in **Send fleet**. You must personally explore the destination first.
Ships may leave with any cargo that fits. Ground troops are optional. You can attack a neutral,
enemy, allied or own planet, including your origin to fight hostile units there. Attack never transfers ownership.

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
    L -->|No| E[Calculate free surviving capacity]
    E --> F[Share available loot proportionally]
    F --> G
    G --> J{Own planet at return?}
    J -->|Yes| M[Land units and unload cargo]
    J -->|No| N[Stay in orbit with cargo]
```

A lone side wins immediately. A friendly destination still triggers combat, so your
fleet can fight alongside an ally without taking their resources. A destroyed fleet
gets no loot even when its allies win. If survivors cannot fly home, the usual
stranded return rules apply.

For example, two winning attack fleets with 100 and 300 cargo space share 200
resources by taking 50 and 150. If the planet holds 600, they take 100 and 300
and leave 200. See [battle settlement](battles.md#attack-and-loot).

Captured ships do not help to carry the loot of their own battle. They return with the attack fleet, and the captured
fighters use the free hangars of all your fleets there. See [ship capture](battles.md#ship-capture).

## Colonization

Choose **Colonize** in **Send fleet** on an explored planet. The dialog shows the used and
available planet slots. The fleet must carry at least one troop to establish control of the
surface. Deployment cargo, fighter and troop limits apply. Survivors remain stationed on success.

No colony slot or planet is reserved. At arrival the engine checks the sender's exploration,
the current owner and the player's planet limit. Stationed units alone do not claim a planet.
The first successful arrival claims it, adds it to the player's colonies and starts production
at that instant. Units join the sender's garrison and cargo is added to the existing stock.
A colonizer at an occupied target joins any battle there and returns with survivors. An unowned target triggers
one [battle](combat-rounds.md) per destination and second. All stationed units and
simultaneous arrivals fight except outbound exploration probes. A claim requires a
winning side with surviving troops and a surviving claimant. Other colonizers return
with survivors and cargo that still fit. Stranded units and excess cargo stay at the
destination. A destroyed fleet adds its entire resource cargo to the battle planet and
has no return leg. A second simultaneous colonization by the new owner returns home
with its surviving manifest because the planet is already occupied.

On success the new owner also lands their existing orbit here. Passengers and ships join the surface and their cargo enters stock.
Other players retain their orbits. A neutral planet under conquest can still be colonized.
The conquest then continues against the new owner, unless both are on the same side.

## Conquest

Choose **Conquer** in **Send fleet** to take an explored planet from its owner. A side is
an alliance or a player without one. The fleet deploys as usual and starts a **24-hour**
countdown. Its arrival does not cause a battle.

**A conquest can be started and kept with ships alone. Ground troops are only needed to occupy
the planet after the final battle.**

| Moment    | What the side needs                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Departure | Any valid fleet, even without troops                                                                    |
| Start     | Any unit on the planet after the battle of that second, if there is one. Units of an ally are enough    |
| Countdown | Any unit on the planet, in orbit or on the surface. One ship of an ally is enough                       |
| End       | A surviving troop, no surviving troops or defenses of any other side, and a free slot for the conqueror |

```mermaid
flowchart TD
    A[Send any fleet, with or without troops] --> B[Arrive]
    B --> C{Is there another cause for a battle?}
    C -->|Yes| D[Battle]
    D --> E{Does a unit of the side remain on the planet?}
    E -->|No| F[No conquest]
    C -->|No| G{Can the conquest start?}
    E -->|Yes| G
    G -->|No| H[Stay deployed and notify the player]
    G -->|Yes| I[24-hour countdown]
    I --> J{Does the side keep a unit on the planet, owned by another side?}
    J -->|No| K[Cancel at once and lose the progress]
    J -->|Yes, until the end| L[Final battle]
    L --> M{Did a troop of the side survive?}
    M -->|No| N[The conquest fails and survivors stay]
    M -->|Yes| O{Do troops or defenses of other sides remain?}
    O -->|Yes| N
    O -->|No| P{Free planet slot?}
    P -->|No| N
    P -->|Yes| Q[The planet changes owner]
```

**Start**

- Principal planets cannot be conquered. The planet cannot belong to your side at arrival.
  Neutral planets are allowed.
- You can start with every planet slot in use. The slot is checked only at the end.
- Each side can have one active conquest per planet. When several fleets of a side arrive
  together, the player of the first task is the beneficiary. The others deploy.
- If a battle of that second destroys the conquest fleet, the conquest still starts when units of
  an ally remain on the planet, deployed before or in that second. Allied fleets that attack or
  transport and go home do not count.
- For example, Ana and Bruno are allies, both send a conquest and Ana's task is first. If her fleet is
  destroyed but Bruno's survives, the conquest starts and Ana is the beneficiary.
- Rival sides can conquer the same planet at the same time, each with its own countdown.
- Units already deployed on the planet can start a conquest from it with a local mission.
- Every start gives a new 24-hour countdown.

**During the countdown**

- Any unit of the side keeps the conquest alive. The beneficiary does not need units there.
  Troops can arrive at any time, even in the last second.
- The conquest is cancelled when no unit of the side remains, whether it left or was
  destroyed, or when the planet starts to belong to the side.
- Alliance changes count at once. The conquest is cancelled if the units that kept it are no longer
  of the same side, or if the beneficiary and the owner become allies. Leaving the alliance
  later does not recover it. If other units of the side remain, it continues.

**Who sees it**

- The conquest is less secret than the planet. The beneficiary, their alliance and the time left are
  shown on the planet to everyone who explored it, and in Fleets to its owner, to
  the owner's allies and to players with units there.
- An ally of the owner who has not explored the planet sees the conquest in Fleets with only the
  coordinates of the planet. Stock, units, defenses and queues are never shown.

**End**

- The expiry causes a battle with every unit on the planet and every arrival of that second.
  It happens even if the side has no troops, and then the conquest fails although every enemy falls.
- Orders to leave in the last second depart after the battle, so retreating then does not avoid it.
- Only the survivors at the end of that battle count. What they do next does not matter. For example,
  the troops of an allied attack count even though they return home afterwards.
- Troops and defenses of every other side must be destroyed, including those of third parties that are
  not conquering it. Enemy ships do not prevent the conquest. A draw follows the same rule.
- When conquests of several planets end in the same second, they also started in the same second, so
  the fleet that was sent first is decided first. A player with one free slot gets that planet, and
  a colony lost in a later one does not free a slot in time. Colonizations of that second take their slots before.
- On success the planet and its stock change owner. The beneficiary's orbit lands and the
  previous owner's surviving ships move to orbit.
- The previous owner's builds are cancelled. The cost of the active ones returns to the stock of the
  planet, so the new owner gets it. Queued builds were not paid yet. A build that finishes in that same
  second is delivered before the battle.
- The conqueror and the owner receive messages at the start and at the end. Only the
  conqueror learns why a conquest failed. There is no protection period afterwards.

**Starting again**

| Conquest                                                 | In the second of an expiry                   |
| -------------------------------------------------------- | -------------------------------------------- |
| New one of the side whose conquest ends then             | Rejected. The fleet stays deployed           |
| Active one of a rival                                    | Continues if its side keeps units            |
| New one of a rival that arrives then                     | Starts against the resulting owner           |
| Local order given then by the side whose conquest failed | Arrives one second later and starts normally |

For example, Ana and Bruno are rivals and conquer Carla's planet. Ana arrives at 10:00 and
Bruno at 12:00. At 10:00 the next day everyone fights. If Ana's side keeps a troop and all the troops and
defenses of Bruno and Carla fall, Ana gets the planet. Bruno's conquest continues against Ana
if he still has ships there, and he can bring troops before 12:00. If Bruno has nothing left,
it is cancelled. If Bruno's troops survive, Ana's conquest fails.

If Ana and Bruno become allies during the countdown, both conquests continue. The first to
succeed cancels the other because the planet now belongs to its side. When both expire in
the same second, the first task wins.

## Abandoning a planet

The player can give up a colony from its image in the list of planets or from the
[planets section](#planets-section). It is immediate, cannot be
scheduled and cannot be undone. The principal planet cannot be abandoned.

- The planet becomes neutral and its slot is free again. It stays explored. It continues producing, without
  the bonuses of the player.
- **Stock:** it stays on the planet, with the full cost of the active builds. The queues are emptied.
- **Defenses:** they are destroyed, and their bonuses are lost. The points earned are kept.
- **Ships:** they move to orbit. Fighters without a berth stay on the surface.
- **Heroes of a [special planet](#special-planets):** they disappear, wherever they are.
- **Troops:** they stay on the surface and still belong to the player. They fight in the battles of
  the planet, and a fleet can collect them.
- **Fleets on their way** to the planet, returns included, follow the usual rules: they stay in orbit there.
- **Active conquests** of other players continue against the neutral planet, with a final battle
  against whoever is there. Nobody receives a message.

The order runs after everything else that happens in the second in which it is received. A battle comes
first, with the defenses in it, and if the planet is lost the order is rejected. A fleet sent just
before still leaves with its cargo. The slot is free from the next second.

Anyone who explored the planet can colonize it again, including the previous owner.

## Deploy and transport

All missions except exploration require personal exploration by departure.
**Deploy** and all returns use the owner at arrival. At home the fleet delivers everything to the surface and stock. Elsewhere it stays in orbit, even
at allied and neutral planets. Two orbits belonging to the same player merge after
combat, combining units and cargo and keeping the earlier arrival time.

**Transport resources** deposits the specified amount, up to the cargo remaining
after losses, and returns with the rest. The recipient can be any explored planet.
Transport and deployment join battles without starting them.

Only **Attack**, **Transport resources** and **Conquer** may select the origin itself. The whole
mission takes one second. There is no second flight. The fleet fights if a battle
occurs at departure or arrival and retains its local presence. Use a local transport
to unload part of an orbital hold without moving away.

## Sending a fleet

In Galaxies, each planet card offers **Quick exploration** above **Send fleet**.
Quick exploration sends one probe from the selected colony. **Send fleet** uses that colony
as the initial origin. Origins include the home planet, every colony and every planet with a fleet in orbit or mobile fighters on the surface.
Destinations also include planets with stranded units and the origin for local missions.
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
**Deploy** to leave that probe there instead. Mixed fleets and orbital forces can deploy, transport, attack or colonize. The dialog shows the available
units, fighter berths, troop seats, cargo limit and flight duration. The cargo limit includes the player's
`FLEET_CARGO_BONUS` and is rounded down to whole resources.

In Galaxies, **Move units** opens orders from an orbit. Only colonies supply cargo
from stock. From orbit, select ships and the portion of their existing cargo to take.
Moving the whole fleet carries the entire hold that fits. Both a split and a full departure
need a free slot. For example, leaving 800 cargo with only 500 capacity drops 300
into stock. The same adjustment applies after losses. Troops and fighters without
seats or hangars stay on the surface. If no ships remain, all cargo drops and
the fleet closes. Mobile fighters can depart from the surface at their own speed
using a free slot, even without an orbit. To pick up troops and zero-speed fighters,
deploy ships there and include the passengers in the next order.

### Cargo above the limit

The cargo limit is checked at departure. The cargo that was allowed then stays aboard even if the player loses a
`FLEET_CARGO_BONUS` later (for example, the Millennium Falcon):

- **Flights and returns** arrive with all of it. A **transport** unloads its whole deposit.
- **Orbits** keep it until their next order.
- **The limit is checked again** when a fleet is adjusted: after a battle, when it stays in the orbit of a planet, when
  an orbit leaves (all of it or a part), or when its own flight loses a hero ship. The excess stays on that planet, and in the
  middle of a flight it is lost.
- **In a battle** the bonuses are those of its start. A hero that dies still counts for the cargo and the loot of that
  battle.

## Recalling a fleet

The player can interrupt an outbound flight. The fleet turns around and goes back to its origin. It is
immediate and cannot be scheduled. Returns and local missions cannot be recalled.

- The return lasts as long as the time already travelled, with a minimum of one second. A fleet that
  leaves at 10:00 for a 60-minute trip and is recalled at 10:20 is home at 10:40.
- The units and the cargo come back and the mission never happens. The fleet keeps its slot until it
  arrives.
- An order received when the fleet has already arrived is rejected, even if the engine is late. An
  order received before is valid even if it runs later.
- It arrives as any other return: it lands at a planet of the player and stays in orbit elsewhere.
  An origin lost during the flight, or an orbit from which the fleet left, are examples.
- The target stops seeing the fleet and nobody receives a message. Players who watch the origin see
  the fleet coming back.
- A conquest that was cancelled because the departure left it without units is not recovered.

## Automatic exploration

An exploration can be automatic. When the probe returns, it leaves again in the same second for the
next planet, without the player doing anything. It is for discovering planets, so it only reports the
relevant ones: a trip has an [exploration report](#exploration-reports) if, at its arrival, the planet is
special or has an owner. The other planets are explored too, but without a message.

- **First planet:** the one chosen by the player.
- **Next planets:** in the order of the coordinates (`1:1:1:1`, `1:1:1:2`...). Planets already explored
  by the player are skipped, and those to which one of their probes is already on its way. The planet
  is chosen when the probe leaves.
- **End:** at the last planet of the map. It does not start again from `1:1:1:1`. The player receives
  a message.
- **It stops** when the probe cannot leave again, for example without a free fleet slot, without a
  probe of the same type or when the origin is no longer owned. The player receives a message with
  the reason.
- **The orders of the player go first.** In the second of the return, every departure ordered by the
  player leaves before, and can take the last slot or probe. The first trip of an automatic exploration
  is also an order of the player.
- **Turning it off:** the player can do it at any moment of the trip. The probe completes it and lands.
  If it had not arrived yet, that trip is a manual exploration and always has a report.
  [Recalling the fleet](#recalling-a-fleet) also turns it off.
- Several can run at once, each one with its own probe and slot.
- If the origin is lost, the probe stays in orbit there, as any other return.
- Players who see the fleet cannot know that it is automatic.

## Exploration reports

A manual exploration always creates an **exploration report** (a message), for any planet. An
[automatic one](#automatic-exploration) only does it if the planet is special or has an owner. To get
the details of another planet, explore it manually.

The report has a snapshot of the planet at that moment: name, coordinates, owner and race, resources, resource
quality, special flags and units grouped by player and location. Orbital cargo is private.

- **Invisible units** are shown as _cloaked units_ (same card as any unit, with `???` as the
  amount): the report says that they exist but not which unit or how many. With
  `STEALTH_FLEETS_DETECTION_BONUS` they are fully visible. Nothing gives that bonus for now.
- The owner of the explored planet is not notified by the exploration report.

The [observer rules](battles.md#battle-observers) cover battle reports.
The main interface shows the player's flights, the units deployed on other planets (with a
button to move them), the [incoming and outgoing fleets](battles.md#incoming-fleets-and-visibility)
of other players and the units of other players already on the player's planets and deployments.
The section **Fleets** shows first the planets of the player with their units and a button to send a fleet from them. Whole-fleet stealth remains an optional special, separate from invisible units.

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

A change of members can cancel active conquests at once. See [Conquest](#conquest).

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

Messages can be read and deleted. The inbox shows 20 messages per page, newest first, with the total of messages and
pages. The open page is updated every 30 seconds, and a new message never changes the selected page. If the last page
becomes empty after deleting its messages, the inbox goes to the new last page. The player can mark all the messages as
read, also the ones of the other pages.

The navigation bar and the envelope of the header, which opens the inbox, show the unread messages of the whole
inbox, in every section. They are updated every 30 seconds.
Nothing is updated while the browser tab is hidden, and everything is updated when the player comes back to it.

## Ranking

The Ranking section orders all the players by their total points, 20 per page, with their race, their alliance and the
points of researches, builds and battles. Points are never lost. In a tie, the player who reached the score first goes
first, and then by name. An open page is updated every minute, and a new score can take up to two minutes to appear.

## Logs

The Logs section lists the tasks of the player, 20 per page: every order and every end of a research,
build or flight. The last executed tasks go first. The player can filter by status (completed, failed,
cancelled or pending), by type (fleets, researches, builds, planets or alliance) and by day. For the pending tasks, the day is the planned one and the next
task goes first.

Each task shows its status, its dates and the reason if it failed. It also shows the planets, units,
researches, cargo, cost and duration when it has them. A flight shows the units and the cargo it had
when it departed, even if it lost them later. A departure can take less than its order, for example after a battle in
the same second. Then it also shows what the player had requested. A pending or failed departure shows its order. A planet that the player has not explored only shows
its coordinates. The end of a conquest is never listed.

The **result** is separate from the status. The status only tells if the order could be executed, so a lost battle is a
completed task. A flight shows if it explored, delivered, colonized, started a conquest or returned, and the battle with its
losses and loot. After a battle it also shows how the fleet ended: **destroyed** if nobody survived, or **on the surface**
if there were survivors without a place in a ship. A conquest can start even if the fleet that
ordered it was destroyed, thanks to an ally, so the log shows both things. An automatic exploration without
report is also in the log as explored. It has a link to the battle or exploration report
while the player keeps that message. Each task has an identifier that can be copied to report a problem.

## Server status

Any player can see if the game works: green, yellow (more than 2 seconds late) or red (more than 30 seconds late, or
blocked by a task, with the second that it cannot complete). The page also shows how long the engine takes to process the seconds with tasks, and the slowest
ones with their version of the game, tasks, battles and units. It never says who fights or where. See
[how it works](alpha/11-engine-status.md).

## Battle simulator

Open the battle simulator in the game navigation. Add players to the defending side
or to numbered attacking sides. Each side fights all other sides. Attacking troops
land automatically. Only defenders can field orbital and ground defenses, including
custom ones. Choose a race and select troop or ship cards, then set quantities.
Each player can include one copy of each hero. Total bonuses combine race, selected
units and optional manual bonuses. Changing race clears catalog selections and keeps
custom units and manual bonuses. A new simulation uses a fresh seed.
The units of the [special planets](#special-planets) are not in the list on purpose: which units each planet gives is
a secret, and the server never sends them in the catalog of a race. They can be simulated as custom units, with their
bonuses as manual ones.
Choose a local history entry to restore its inputs and exact outcome. The browser
retains the ten most recent simulations per username. Clearing history
does not delete real battle messages. See the [implementation notes](combat-implementation.md).

## Not implemented yet

Activatable specials,
the scheduling UI for researches and units, and the content of the races
other than pirates. See the [roadmap](roadmap.md).
