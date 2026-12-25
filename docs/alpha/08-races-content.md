# 8. Content of the races

The alpha has five races: **pirates** (done), **humans**, **cyborgs**, **fotox** and **ghosts**.

## Decided

- Saurians and elders are not in the alpha. The race selector shows them disabled and the API rejects them.
- First agree the criteria for the stats and abilities. Then decide which units are stronger than others.
- Capturing units is not part of the alpha. It is in the [roadmap](../roadmap.md#capture-units).

## Abilities that work today

Checked in the code on 2026-12-25.

| Ability of a unit                    | Status | What it does                                                                                                         |
| ------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------- |
| Hero (`isHero`)                      | ✅     | One per player. Its bonus applies to the whole player                                                                |
| Bonus of the unit (`bonus`)          | ✅     | Given to the player, **multiplied by the amount** of units                                                           |
| Shield piercing                      | ✅     | The damage ignores the shield                                                                                        |
| Invisible                            | 🟡     | Hidden in reports and incoming fleets, but not in battle. No content gives the detection bonus, so it has no counter |
| Organic (ships)                      | 🟡     | No shield, and its hull regenerates between rounds. See the problem below                                            |
| Ground / orbital defense             | ✅     | Each one has its own [targets](../combat-rounds.md#who-can-attack-whom)                                              |
| Star fighter / cruiser               | ✅     | Can attack troops and be attacked by them. Fighters travel in carriers                                               |
| Probe                                | ✅     | Explores                                                                                                             |
| Frigate, destroyer, carrier, station | 🟡     | The same class in battle. Only their stats are different                                                             |
| Capturable                           | ❌     | Shown in the interface, no effect                                                                                    |
| Kamikaze                             | ❌     | No effect                                                                                                            |
| Airborne                             | ❌     | Shown in the interface, no effect: airborne troops also wait until round 2                                           |
| Medic                                | ❌     | A name only                                                                                                          |
| Activatable specials                 | ❌     | Not started                                                                                                          |

Bonuses of a race, research or hero: all of them work except `FLEET_CAPTURE_BONUS`, `STEALTH_FLEETS_BONUS`
and `INTERGALACTIC_TRAVEL_BONUS`. `FLEET_ENERGY_BONUS` and `TROOPS_POPULATION_BONUS` have their
formula, but **the database drops them** because they are missing in `BonusModel`.

## Problems found with the battle resolver

100 battles of the Pirate Brigantine against a copy with one difference. _Left_ is the share of the
winning fleet that survives.

| Difference                                      | 1 ship vs 1 | 100 vs 100          | 1,000 vs 1,000      |
| ----------------------------------------------- | ----------- | ------------------- | ------------------- |
| +10% attack                                     | wins        | wins, 22% left      | wins, 21% left      |
| Shield piercing (the shield is 7% of its life)  | wins        | wins, 18% left      | wins, 18% left      |
| Shield piercing when the shield is 30%          | wins        | wins, 43% left      | wins, 43% left      |
| Organic with the +20% regeneration of the fotox | wins        | **loses**, 18% left | **loses**, 18% left |
| Organic with +100% regeneration                 | wins        | **loses**, 17% left | **loses**, 18% left |

1. **Being organic is a penalty in large fleets.** A group has one damaged unit at most, so only one
   ship regenerates per round, but every ship loses its shield. The bonus of the fotox works against them.
2. **Piercing is worth as much as the shields of the enemy.** The shields of the pirate ships are 5–9% of their
   life, so it is close to +8% attack.
3. **The base values of the ghosts are very strong.** They multiply every level: 150 of energy is always
   +50% of ships, and 50 of population is five times the troops of the pirates. Twice the ships is about four times the strength.

## Proposed criteria

**Not decided.** The pirates are the reference, so their values do not change.

**1. One number to compare units:** `power = √(attack × (health + shield))`. In the tests, with the same
budget, the unit with more power per cost always won when the difference was clear.

**2. Each type of unit is compared by what limits it.** Ships by **energy**, troops by **population**
(each one uses one place) and defenses by **metal**. Metal and time decide how fast they are replaced.

| Role             | Pirate reference | Power per energy | Metal per energy |
| ---------------- | ---------------- | ---------------- | ---------------- |
| Basic fighter    | Scrap Fighter    | 1.5              | 1.4              |
| Advanced fighter | Star Fighter     | 2.0              | 2.9              |
| Cruiser          | Cruiser          | 1.8              | 2.6              |
| Frigate          | Brigantine       | 1.6              | 3.7              |
| Capital ship     | Imperial Corsair | 1.7              | 3.7              |
| Hero ship        | the three heroes | 5.8              | 3.8 – 5.0        |

| Role                         | Pirate reference        | Power per unit | Metal per unit |
| ---------------------------- | ----------------------- | -------------- | -------------- |
| Basic / medium / elite troop | Cadet, Officer, Corsair | 10 / 17 / 30   | 25 / 75 / 125  |
| Orbital defense              | Laser Cannon            | 92             | 300            |

**3. Same roles in every race:** a probe, two fighters, a cruiser, a frigate, a capital ship, three troops, an orbital
defense and the heroes. A race can change one role for its own unit (for example a ground defense).

**4. Every advantage is paid.** The power of a role stays within ±10% of the reference. Inside it, a race moves
points between attack, health, shield, speed, cargo, cost and time.

| Ability         | Price                                                                                |
| --------------- | ------------------------------------------------------------------------------------ |
| Shield piercing | 10% less power                                                                       |
| Invisible       | 10% less power                                                                       |
| Organic         | Depends on the solution for the regeneration                                         |
| Base race value | The power of each unit is divided by it: with +50% energy, 1/1.5 of power per energy |

**5. Bonuses only on heroes.** A normal unit with a bonus would add it once per unit, without limit.

**6. No unit uses an ability without effect** until it is implemented.

**7. Check with the simulator:** the full fleet of a race against each other race, with the same energy and
researches. No race wins against all the others.

### Proposed identities

| Race    | Strong in                                   | Weak in                 |
| ------- | ------------------------------------------- | ----------------------- |
| Pirates | Attack of troops, cargo to loot             | Defenses, shields       |
| Humans  | Shields (25–30% of their life) and defenses | Speed, against piercing |
| Cyborgs | Shield piercing, many fleets, more planets  | Cost, against the fotox |
| Fotox   | Health and attack. No shields to pierce     | Cargo, build time       |
| Ghosts  | Invisible and fast units                    | Health                  |

Cyborgs are good against humans, and fotox are good against cyborgs.

## Work per race

1. The owner approves its identity, units, heroes and values.
2. Names and descriptions in English and Spanish.
3. Images of the race, researches and units. The humans have 8 research images. The others have none.
4. The content in `assets/`. A new mechanic goes in another pull request first.
5. The balance check, also against the [initial garrisons](../game.md#initial-garrisons), and the time until
   the first colony (about 8 hours for the pirates).

The names of units and researches cannot be repeated between races. The battle tests only use pirate content today.

## Open decisions

1. Are these criteria and identities approved?
2. How does the hull of organic ships regenerate in large fleets? _Recommendation: each round recover a
   share of the hull lost by the group in the battle, which can bring ships back, and measure it in the simulator._
3. Do the ghosts keep 150 of energy and 50 of population? _Recommendation: 110 and 15._
4. What is the bonus of the humans? _Recommendation: +10% ship shields._
5. What do the ghosts get instead of `STEALTH_FLEETS_BONUS`, and the pirates instead of `FLEET_CAPTURE_BONUS`,
   while they have no effect?
6. Which race goes first? _Recommendation: humans._
7. Until its content is ready, are humans, cyborgs, fotox and ghosts also disabled? Today they can be
   chosen, but that player cannot build or research anything. _Recommendation: yes._

## Tests

For each race: valid content and translations in both languages, every image exists, all
requirements can be reached, and a new player can research, build, explore and colonize.
