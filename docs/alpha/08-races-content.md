# 8. Content of the races

The alpha has five races: **pirates**, **humans**, **cyborgs**, **fotox** and **ghosts**. All of them have their researches,
units and heroes. Most images are pending: they come in another pull request.

## Decided

- Saurians and elders are not in the alpha. The race selector shows them disabled and the API rejects them.
- All the units are designed again from zero, also the pirate ones. The old values were only examples.
- A unit is balanced with everything: attack, life, speed, capacities, abilities, metal, build time and, above all, energy.
- Each race unlocks units and heroes in the early, mid and late game. Some races are better in one phase, but all stay competitive.
- **Only heroes give bonuses.** Each race has its own heroes, and some are better than others.
- The ghosts start with 110 of energy and 15 of population.
- The humans get +2 fleets, +10% ship shields and more population.
- The regeneration of the fotox recovers each round a part of the hull lost by the whole group, so ships can come
  back. Any organic ship recovers 10%, and the fotox add another 10%.
- Stealth fleets have their own pull request. The bonus of the ghosts stays.
- [Capturing ships](../battles.md#ship-capture): 20% for the pirates, and 10% more with each of three heroes, one of each phase.

## Race selection

The create player page shows the description, tags, starting values and bonuses of each race, which come from the server,
and its strong and weak points. Those points are texts chosen by hand in `frontend/src/utils/raceTraits.ts`: **review them
when the balance of a race changes**. The images of all the races except the pirates are pending: without them the page
shows a plain background.

## Race selection

The create player page shows the description, tags, starting values and bonuses of each race, which come from the server,
and its strong and weak points. Those points are texts chosen by hand in `frontend/src/utils/raceTraits.ts`: **review them
when the balance of a race changes**. The images of all the races except the pirates are pending: without them the page
shows a plain background.

## Abilities that work today

Checked in the code on 2026-12-25.

| Ability of a unit                    | Status | What it does                                                                                                   |
| ------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------- |
| Hero (`isHero`)                      | ✅     | One per player. Its bonus applies to the whole player                                                          |
| Bonus of the unit (`bonus`)          | ✅     | Given to the player, **multiplied by the amount** of units                                                     |
| Shield piercing                      | ✅     | The damage ignores the shield                                                                                  |
| Invisible                            | 🟡     | Hidden in reports and incoming fleets, but not in battle. A hero of each of the other races can detect it      |
| Organic (ships)                      | ✅     | No shield. Its group recovers part of the lost hull between rounds: [rules](../combat-rounds.md#organic-ships) |
| Ground / orbital defense             | ✅     | Each one has its own [targets](../combat-rounds.md#who-can-attack-whom)                                        |
| Star fighter / cruiser               | ✅     | Can attack troops and be attacked by them. Fighters travel in carriers                                         |
| Probe                                | ✅     | Explores                                                                                                       |
| Frigate, destroyer, carrier, station | 🟡     | The same class in battle. Only their stats are different                                                       |
| Capturable                           | ✅     | Only normal ships: [rules](../battles.md#ship-capture)                                                         |
| Kamikaze                             | ❌     | No effect                                                                                                      |
| Airborne                             | ✅     | They fire from round 1 when they land. The other troops wait until round 2                                     |
| Medic                                | ❌     | A name only                                                                                                    |
| Activatable specials                 | ❌     | Not started                                                                                                    |

Bonuses of a race, research or hero: all of them work except `STEALTH_FLEETS_BONUS`
and `INTERGALACTIC_TRAVEL_BONUS`.

## How the battle affects the design

Measured with the battle resolver.

- Attack and life are worth the same. A group with twice the attack is as strong as one with twice the life.
- **Shield and health are the same**, except against shield piercing. "Little health and many shields" is only a
  weakness against piercing, unless a bonus regenerates the shields.
- Piercing wins with 45% of the fleet left against ships with 30% of shield, and with 56% against 45% of shield.
- The enemy shoots more at the groups with more metal (amount × cost). An expensive unit protects the others.
- Large ships have a small advantage: a damaged ship still shoots with all its attack.
- Troops only hit troops, fighters, cruisers and defenses. Frigates and larger ships are safe from them.
- Ground defenses only hit troops. Orbital defenses only hit ships, and shoot once before the battle.
- Organic ships are the **counter of shield piercing**: they have no shield to pierce, and the piercing ships paid for an
  ability without use. In even battles, between a third and half of the fotox ships destroyed come back.
- Their weak points are the small groups and a large attack at once, because a group that is destroyed does not come back.
- Troops use one place of the population, and one seat, whether they are weak or strong.

## Criteria for the units

**1. Every unit has a budget of points, and its energy decides how many.**

`points = (√(attack × (shield + health)) + 20 × fighter seats + 5 × troop seats + cargo / 20) × speed factor`

The speed factor is `(speed / 1000)^0.2`: a ship that is twice as fast has 13% less for the rest. Fighters use 0.9,
because they need a carrier to travel.

**2. The phase decides the price.** Late units are better for the same energy, and early units for the same metal.
So early units are still useful to replace losses.

| Phase | Points per energy | Metal per energy of a fighter | Metal per energy of the rest |
| ----- | ----------------- | ----------------------------- | ---------------------------- |
| Early | 2.4               | 1.5                           | 2.7                          |
| Mid   | 2.7               | 2.1                           | 3.0                          |
| Late  | 3.2               | 3.2                           | 4.0                          |

These values come from the human units that the owner approved. What decides the phase is **when** a player unlocks the unit.

| Phase | Decided by the owner                       |
| ----- | ------------------------------------------ |
| Early | The first day, after a few hours           |
| Mid   | About two weeks, always in the first month |
| Late  | About three months                         |

All the researches take 10 times longer than before to get these times. The first day changes little, because it was
limited by the metal. Estimated times of some units (weapons / shields / health / population / training):

| Troop                                         | Levels                 | Only troops | Average player | All the researches equal |
| --------------------------------------------- | ---------------------- | ----------- | -------------- | ------------------------ |
| Imperial Recruit                              | 1 / 1 / 2 / 3 / 2      | 1.3 hours   | 2.6 hours      | 5.3 hours                |
| Imperial Probe (its own researches)           | –                      | 42 minutes  | 1.1 hours      | 3.1 hours                |
| Imperial Fighter (its own researches)         | –                      | 1.5 hours   | 2.7 hours      | 6.2 hours                |
| Imperial Frigate (its own researches)         | –                      | 3.6 hours   | 6.9 hours      | 13.8 hours               |
| Imperial Assault Fighter (its own researches) | –                      | 14 days     | 27 days        | 52 days                  |
| Captain Aurelio Kane                          | 5 / 4 / 5 / 6 / 6      | 15 hours    | 32 hours       | 2 days                   |
| Imperial Infantry                             | 10 / 10 / 11 / 10 / 10 | 7 days      | 13 days        | 25 days                  |
| Captain Marcus Varn                           | 12 / 11 / 12 / 11 / 11 | 14 days     | 29 days        | 58 days                  |
| Imperial Heavy Infantry                       | 14 / 14 / 14 / 14 / 13 | 44 days     | 83 days        | 161 days                 |
| Pirate Cadet                                  | 4 / 2 / 3 / 1 / 1      | 2.5 hours   | 5.8 hours      | 13 hours                 |
| Pirate Officer                                | 12 / 11 / 11 / 10 / 8  | 11 days     | 26 days        | 44 days                  |
| Pirate Corsair                                | 15 / 14 / 12 / 11 / 8  | 42 days     | 89 days        | 215 days                 |

They assume 4 planets after 25 days, half of the metal for research, and a research running 80–95% of the time.

**3. Build time:** one second per metal, the same speed at which a planet produces it. Defenses take half, and hero ships 20% less.

**4. The role decides where the points go.**

| Role           | Points in combat | Attack : life | Speed | The rest goes to                    |
| -------------- | ---------------- | ------------- | ----- | ----------------------------------- |
| Fighter        | 97%              | 1 : 2.5       | 100   | A little cargo                      |
| Cruiser        | 85%              | 1 : 3         | 1,400 | Troops and cargo. Can attack troops |
| Frigate        | 65%              | 1 : 4         | 1,000 | A bit of everything                 |
| Destroyer      | 97%              | 1 : 3         | 600   | A little cargo                      |
| Carrier        | 15%              | 1 : 12        | 800   | Fighters, then troops               |
| Battle station | 90%              | 1 : 4         | 300   | Fighters and troops                 |

**5. Abilities are paid with combat points:** piercing 10%, invisible 5%, regeneration of the fotox 8–20%.
Airborne troops pay 15–20%, because they fire one round before when they land. Heroes pay nothing for it.

**6. Each race changes the budget.** The multipliers of the early, mid and late game include its weak and strong points.

| Race    | Points             | Shield | Speed | Metal | Time | Other                                                        |
| ------- | ------------------ | ------ | ----- | ----- | ---- | ------------------------------------------------------------ |
| Pirates | 0.98 / 0.95 / 0.92 | 7%     | ×1.2  | ×1    | ×1.4 | Cargo ×1.5. One weak ground defense, no orbital defense      |
| Humans  | 1.02 / 1.01 / 1.03 | 25%    | ×0.8  | ×1    | ×1   | The best defenses                                            |
| Cyborgs | 1.02 / 1.06 / 1.04 | 10%    | ×1    | ×0.8  | ×0.6 | Smaller units (×0.6). Cruisers and destroyers pierce shields |
| Fotox   | 0.82 / 0.77 / 0.83 | 0      | ×1    | ×1    | ×0.9 | Cargo ×0.5. Organic                                          |
| Ghosts  | 0.97 / 1.01 / 1.05 | 55%    | ×1.3  | ×1    | ×1   | Invisible. Capacities ×0.6                                   |

**7. Troops** are compared per place of population: about 10, 21 and 40 of power, for 20, 100 and 250 of metal. A race with
less base population has better troops, and the cyborgs, with the double, have weaker ones until the replicants.
The first troops are always better for the same metal and the same training time.
**8. Defenses** use only metal and time. With the same metal as the attacker they lose, but do a lot of damage.

**9. Heroes** have around twice the points of their energy, and 1–4 bonuses. The pirate heroes give the largest ones, because
their ships are the weakest. Troop heroes and defenses do not use energy.

Pirates live from capturing units, so a pirate ship must not be better than the same kind of ship of other races with
the same energy. If it is, capturing makes no sense.

The owner can move a unit away from its budget. The Imperial Fighter is as strong as the Pirate Scrap Fighter and costs less,
so the Pirate Scrap Fighter has fewer points per energy than its phase.

### Check of the five races

Mixed fleets without researches. The number is the difference of fleet left, in favor of the race of the row, in the
early / mid / late game with the same energy.

**Without heroes:**

|             | Pirates         | Humans          | Cyborgs         | Fotox           | Ghosts          |
| ----------- | --------------- | --------------- | --------------- | --------------- | --------------- |
| **Pirates** | –               | –52 / –55 / –82 | –35 / –47 / –76 | –49 / –56 / –77 | –42 / –58 / –80 |
| **Humans**  | +50 / +55 / +81 | –               | +27 / +16 / +25 | +19 / +1 / +20  | +22 / –18 / +23 |
| **Cyborgs** | +34 / +48 / +76 | –28 / –14 / –24 | –               | –46 / –41 / –47 | –12 / +20 / +22 |
| **Fotox**   | +51 / +58 / +76 | –5 / +9 / –24   | +45 / +39 / +42 | –               | +22 / –27 / +28 |
| **Ghosts**  | +43 / +59 / +79 | –21 / +17 / –21 | +11 / –19 / –23 | –22 / +29 / –19 | –               |

**With all the ship heroes of the race up to that phase:**

|             | Pirates         | Humans          | Cyborgs         | Fotox           | Ghosts          |
| ----------- | --------------- | --------------- | --------------- | --------------- | --------------- |
| **Pirates** | –               | –15 / –12 / –65 | +30 / +50 / –14 | +25 / –8 / –29  | –15 / –39 / –60 |
| **Humans**  | +16 / +12 / +65 | –               | +27 / +39 / +8  | +19 / –43 / +56 | –3 / –36 / –25  |
| **Cyborgs** | –28 / –48 / +14 | –28 / –42 / –3  | –               | –46 / –64 / –57 | –24 / –19 / +63 |
| **Fotox**   | –23 / 0 / +23   | –5 / +39 / –42  | +45 / +63 / +66 | –               | –32 / +8 / –54  |
| **Ghosts**  | +16 / +37 / +60 | 0 / +38 / +28   | +25 / +20 / –63 | +35 / +14 / +33 | –               |

- **Pirates** lose without heroes on purpose, because they live from capturing. Their heroes make them strong in the early and
  mid game. They need the captured ships for the late game: this check does not include them.
- **Cyborgs** lose with the same energy and win against everyone with the same **metal**, by 38 to 85. They lose more ships but
  replace them sooner. Doomsday pierces the shields of the ghosts.
- With heroes, no race wins or loses against all the others in the late game, except the pirates.
- **Fotox** win clearly against the cyborgs, whose cruisers and destroyers pay for piercing shields that do not exist. Against
  humans and ghosts it is close, but they lose in the late game with all the heroes.

An early fleet of any race, with level 4 of energy research and half of the energy in frigates full of troops, always wins
against the weakest [garrison](../game.md#initial-garrisons). With level 5 it also wins against the strongest one.

With the same metal, a defense loses against the troops or fighters of its phase, but the attacker loses a large part of the army.

## Content of each race

"Unlocked" is the estimated time of an average player who goes for that unit. All the values are provisional until the alpha is played.

### Humans

An **empire**: strong shields, the best defenses and slow ships. The owner reviewed the troops, the two troop heroes, the probe, the two
first fighters and the first frigate one by one. The Imperial Paratroopers came later: strong when they land, and poor
defenders for their metal.

| Ship                     | Kind      | Unlocked | Metal  | Seconds | Energy | Attack | Shield | Health | Speed | Cargo  | Fighters | Troops |
| ------------------------ | --------- | -------- | ------ | ------- | ------ | ------ | ------ | ------ | ----- | ------ | -------- | ------ |
| Imperial Probe           | Probe     | 1.1 h    | 100    | 90      | 25     | 1      | 0      | 10     | 8,000 | 0      | 0        | 0      |
| Imperial Fighter         | Fighter   | 2.7 h    | 75     | 75      | 50     | 70     | 30     | 210    | 80    | 50     | 0        | 0      |
| Imperial Assault Fighter | Fighter   | 27 days  | 240    | 240     | 115    | 200    | 90     | 480    | 80    | 100    | 0        | 0      |
| Imperial Eagle Fighter   | Fighter   | 73 days  | 770    | 770     | 240    | 490    | 370    | 1,100  | 80    | 525    | 0        | 0      |
| Imperial Cruiser         | Cruiser   | 11 days  | 1,200  | 1,200   | 400    | 525    | 390    | 1,150  | 1,120 | 1,300  | 0        | 19     |
| Imperial Heavy Cruiser   | Cruiser   | 56 days  | 3,600  | 3,600   | 900    | 1,400  | 1,100  | 3,250  | 1,120 | 3,500  | 0        | 52     |
| Imperial Frigate         | Frigate   | 6.9 h    | 1,000  | 1,000   | 375    | 350    | 300    | 1,000  | 800   | 500    | 10       | 25     |
| Imperial War Frigate     | Frigate   | 16 days  | 2,700  | 2,700   | 900    | 905    | 840    | 2,500  | 800   | 1,650  | 23       | 57     |
| Imperial Grand Frigate   | Frigate   | 73 days  | 10,000 | 10,000  | 2,500  | 3,050  | 2,800  | 8,450  | 800   | 5,500  | 76       | 195    |
| Imperial Destroyer       | Destroyer | 18 days  | 5,400  | 5,400   | 1,800  | 3,200  | 2,400  | 7,150  | 480   | 3,400  | 0        | 0      |
| Imperial Colossus        | Destroyer | 78 days  | 18,000 | 18,000  | 4,500  | 9,600  | 7,250  | 21,500 | 480   | 10,500 | 0        | 0      |
| Imperial Carrier         | Carrier   | 16 days  | 4,500  | 4,500   | 1,500  | 195    | 575    | 1,750  | 640   | 7,600  | 125      | 190    |
| Imperial Grand Carrier   | Carrier   | 70 days  | 16,000 | 16,000  | 4,000  | 625    | 1,850  | 5,600  | 640   | 24,500 | 400      | 615    |
| Imperial Star Fortress   | Station   | 121 days | 48,000 | 48,000  | 12,000 | 23,500 | 24,000 | 71,500 | 240   | 10,500 | 160      | 315    |

| Troop or defense         | Kind            | Unlocked | Metal | Seconds | Attack | Shield | Health | Ability  |
| ------------------------ | --------------- | -------- | ----- | ------- | ------ | ------ | ------ | -------- |
| Imperial Recruit         | Troop           | 2.6 h    | 20    | 70      | 8      | 2      | 10     | –        |
| Imperial Infantry        | Troop           | 13 days  | 100   | 180     | 17     | 6      | 20     | –        |
| Imperial Paratroopers    | Troop           | 36 days  | 150   | 250     | 20     | 5      | 19     | airborne |
| Imperial Heavy Infantry  | Troop           | 83 days  | 250   | 400     | 34     | 9      | 37     | –        |
| Imperial Machine Gun     | Ground defense  | 1.2 h    | 200   | 100     | 45     | 45     | 100    | –        |
| Imperial Bunker          | Ground defense  | 13 days  | 1,200 | 600     | 110    | 130    | 300    | –        |
| Imperial Citadel         | Ground defense  | 92 days  | 6,000 | 3,000   | 370    | 480    | 1,100  | –        |
| Imperial Missile Battery | Orbital defense | 1.2 h    | 300   | 150     | 180    | 160    | 370    | –        |
| Imperial Railgun         | Orbital defense | 13 days  | 1,500 | 750     | 820    | 710    | 1,650  | –        |
| Imperial Ion Cannon      | Orbital defense | 92 days  | 8,000 | 4,000   | 3,450  | 3,200  | 7,500  | –        |

| Hero                 | Kind            | Unlocked | Metal   | Energy | Attack | Shield | Health  | Bonus                                                           |
| -------------------- | --------------- | -------- | ------- | ------ | ------ | ------ | ------- | --------------------------------------------------------------- |
| Captain Aurelio Kane | Troop           | 32.3 h   | 1,000   | 0      | 110    | 50     | 240     | +20% troop training, +10% troop health                          |
| Captain Marcus Varn  | Troop           | 29 days  | 3,000   | 0      | 220    | 80     | 650     | +20% troop attack, +10% troop health. Pierces shields, airborne |
| Aquila               | Frigate         | 29 days  | 20,000  | 3,500  | 8,100  | 7,500  | 22,500  | +15% ship shields, +10% ship speed, sees invisible units        |
| Terra Invicta        | Station         | 124 days | 100,000 | 15,000 | 53,500 | 53,000 | 160,000 | +10% ship shields, +10% ship health, +1 planet                  |
| Aegis                | Orbital defense | 149 days | 50,000  | 0      | 13,000 | 12,500 | 28,000  | +20% defense shields, +10% defense attack                       |

### Pirates

They live from capturing. Their troops, heroes and cargo are good. Their ships are fast, but weaker and slower to build than the others.
They have no destroyers and no orbital defenses, and Libertalia gives them a battle station in the mid game.

| Ship                     | Kind    | Unlocked | Metal  | Seconds | Energy | Attack | Shield | Health | Speed  | Cargo | Fighters | Troops |
| ------------------------ | ------- | -------- | ------ | ------- | ------ | ------ | ------ | ------ | ------ | ----- | -------- | ------ |
| Spy Probe                | Probe   | 2.6 h    | 100    | 100     | 25     | 1      | 0      | 10     | 10,000 | 0     | 0        | 0      |
| Pirate scrap fighter     | Fighter | 1.1 h    | 120    | 80      | 75     | 80     | 10     | 200    | 90     | 40    | 0        | 0      |
| Pirate Starfighter       | Fighter | 24 days  | 240    | 335     | 115    | 170    | 35     | 470    | 120    | 270   | 0        | 0      |
| Pirate Cruiser           | Cruiser | 11 days  | 1,200  | 1,700   | 400    | 455    | 95     | 1,250  | 1,680  | 1,650 | 0        | 17     |
| Pirate Brigantine        | Frigate | 6.6 h    | 1,000  | 1,400   | 375    | 300    | 78     | 1,050  | 1,200  | 815   | 7        | 19     |
| Imperial Corsair Frigate | Frigate | 16 days  | 2,700  | 3,800   | 900    | 785    | 205    | 2,700  | 1,200  | 2,150 | 20       | 50     |
| Pirate Galleon           | Frigate | 68 days  | 10,000 | 14,000  | 2,500  | 2,500  | 650    | 8,650  | 1,200  | 6,800 | 62       | 160    |
| Wandering Hideout        | Carrier | 16 days  | 4,500  | 6,300   | 1,500  | 170    | 140    | 1,850  | 960    | 9,900 | 105      | 165    |

| Troop or defense    | Kind           | Unlocked | Metal | Seconds | Attack | Shield | Health | Ability  |
| ------------------- | -------------- | -------- | ----- | ------- | ------ | ------ | ------ | -------- |
| Pirate Cadet        | Troop          | 5.8 h    | 25    | 100     | 10     | 0      | 10     | –        |
| Pirate Officer      | Troop          | 26 days  | 75    | 200     | 20     | 0      | 15     | –        |
| Corsairs            | Troop          | 89 days  | 125   | 300     | 25     | 4      | 21     | airborne |
| Pirate Laser Cannon | Ground defense | 2.1 h    | 200   | 140     | 42     | 6      | 75     | –        |

| Hero                 | Kind    | Unlocked | Metal  | Energy | Attack | Shield | Health | Bonus                                                                               |
| -------------------- | ------- | -------- | ------ | ------ | ------ | ------ | ------ | ----------------------------------------------------------------------------------- |
| Jack Spacerow        | Troop   | 4 days   | 1,125  | 0      | 130    | 50     | 250    | +30% troop attack, +15% troop health, +10% troop shields                            |
| Blackbeard           | Troop   | 24 days  | 2,800  | 0      | 230    | 80     | 750    | +35% troop attack, +25% troop health, +15% troop shields                            |
| Luna Bane            | Troop   | 10 days  | 2,800  | 0      | 200    | 80     | 700    | +35% troop attack, +25% troop health, +15% troop shields                            |
| Henry Every          | Troop   | 4 days   | 1,125  | 0      | 130    | 50     | 250    | +30% troop attack, +15% troop health, +10% troop shields                            |
| The Fancy            | Fighter | 20.6 h   | 1,200  | 300    | 890    | 185    | 2,500  | +10% ship attack, +10% ship speed, +10% ship capture                                |
| Libertalia           | Station | 27 days  | 40,000 | 6,000  | 11,000 | 3,100  | 41,000 | +1 fleet, +10% production, sees invisible units                                     |
| Queen Anne's Revenge | Frigate | 27 days  | 20,000 | 5,000  | 6,600  | 1,700  | 22,500 | +15% ship attack, +10% ship shields, +20% cargo, +25% ship speed, +10% ship capture |
| Royal Fortune        | Frigate | 70 days  | 30,000 | 8,000  | 18,000 | 4,650  | 61,500 | +30% ship attack, +10% ship shields, +10% cargo, +35% ship speed                    |
| The Stellar Spectre  | Frigate | 114 days | 50,000 | 10,000 | 23,000 | 5,900  | 78,000 | +30% ship attack, +10% ship shields, +35% ship speed, +10% ship capture             |

### Cyborgs

A **swarm** of cheap and small droids, ready in half the time. Cruisers and destroyers pierce shields. The replicants are their first
strong troops, in the late game.

| Ship                 | Kind      | Unlocked | Metal  | Seconds | Energy | Attack | Shield | Health | Speed  | Cargo  | Fighters | Troops |
| -------------------- | --------- | -------- | ------ | ------- | ------ | ------ | ------ | ------ | ------ | ------ | -------- | ------ |
| Scout Drone          | Probe     | 1.0 h    | 80     | 60      | 25     | 1      | 0      | 10     | 10,000 | 0      | 0        | 0      |
| Swarm Drone          | Fighter   | 2.7 h    | 36     | 22      | 30     | 46     | 14     | 125    | 100    | 49     | 0        | 0      |
| Hunter Drone         | Fighter   | 25 days  | 115    | 69      | 69     | 125    | 36     | 325    | 100    | 130    | 0        | 0      |
| Exterminator Drone   | Fighter   | 65 days  | 370    | 220     | 145    | 300    | 90     | 810    | 100    | 320    | 0        | 0      |
| Piercer Cruiser      | Cruiser   | 11 days  | 575    | 345     | 240    | 285    | 85     | 760    | 1,400  | 770    | 0        | 12     |
| Annihilator Cruiser  | Cruiser   | 51 days  | 1,750  | 1,050   | 540    | 740    | 225    | 2,000  | 1,400  | 2,000  | 0        | 30     |
| Modular Frigate      | Frigate   | 6.8 h    | 485    | 290     | 225    | 195    | 72     | 645    | 1,000  | 355    | 5        | 12     |
| Assembly Frigate     | Frigate   | 15 days  | 1,300  | 780     | 540    | 545    | 205    | 1,800  | 1,000  | 990    | 14       | 35     |
| Matrix Frigate       | Frigate   | 69 days  | 4,800  | 2,900   | 1,500  | 1,750  | 660    | 5,950  | 1,000  | 3,200  | 44       | 110    |
| Autonomous Destroyer | Destroyer | 17 days  | 2,650  | 1,600   | 1,100  | 1,750  | 530    | 4,750  | 600    | 2,100  | 0        | 0      |
| Omega Destroyer      | Destroyer | 73 days  | 8,650  | 5,200   | 2,700  | 5,000  | 1,500  | 13,500 | 600    | 5,950  | 0        | 0      |
| Hive Carrier         | Carrier   | 15 days  | 2,150  | 1,300   | 900    | 115    | 140    | 1,300  | 800    | 4,600  | 74       | 115    |
| Great Hive           | Carrier   | 67 days  | 7,700  | 4,600   | 2,400  | 360    | 435    | 3,900  | 800    | 14,000 | 230      | 355    |
| War Core             | Station   | 115 days | 23,000 | 14,000  | 7,200  | 13,500 | 5,600  | 50,000 | 300    | 6,100  | 91       | 185    |

| Troop or defense | Kind            | Unlocked | Metal | Seconds | Attack | Shield | Health | Ability         |
| ---------------- | --------------- | -------- | ----- | ------- | ------ | ------ | ------ | --------------- |
| Battle Droid     | Troop           | 2.1 h    | 10    | 30      | 5      | 1      | 7      | –               |
| Piercer Droid    | Troop           | 47.2 h   | 25    | 60      | 7      | 1      | 7      | pierces shields |
| Assault Droid    | Troop           | 14 days  | 50    | 90      | 11     | 2      | 13     | –               |
| Replicant        | Troop           | 95 days  | 280   | 420     | 34     | 7      | 38     | –               |
| Automatic Turret | Ground defense  | 1.4 h    | 160   | 60      | 42     | 12     | 110    | –               |
| Armored Sentinel | Ground defense  | 13 days  | 950   | 350     | 95     | 40     | 310    | –               |
| Laser Array      | Orbital defense | 1.4 h    | 240   | 90      | 150    | 45     | 390    | –               |
| Plasma Array     | Orbital defense | 13 days  | 1,200 | 450     | 680    | 200    | 1,750  | –               |

| Hero                      | Kind      | Unlocked | Metal  | Energy | Attack | Shield | Health | Bonus                                                       |
| ------------------------- | --------- | -------- | ------ | ------ | ------ | ------ | ------ | ----------------------------------------------------------- |
| Unit Zero                 | Troop     | 30.3 h   | 850    | 0      | 90     | 30     | 210    | +25% troop training                                         |
| The Oracle                | Troop     | 28 days  | 2,600  | 0      | 190    | 60     | 620    | +15% population, +10% troop attack                          |
| Nova, the First Replicant | Troop     | 115 days | 4,500  | 0      | 270    | 80     | 860    | +20% troop attack, +15% troop health. Pierces shields       |
| Alpha Link                | Carrier   | 27 days  | 12,000 | 2,000  | 780    | 930    | 8,350  | +20% ship building, +15% ship attack, sees invisible units  |
| Doomsday                  | Destroyer | 117 days | 45,000 | 6,000  | 28,000 | 8,300  | 75,000 | all ships pierce shields, +20% ship attack. Pierces shields |

### Fotox

**Living creatures** that close their wounds in battle and bring back destroyed ships. They have no shields, so they
do not have the three shield researches. Little cargo. Their other researches take longer.

| Ship           | Kind      | Unlocked | Metal  | Seconds | Energy | Attack | Shield | Health | Speed | Cargo  | Fighters | Troops |
| -------------- | --------- | -------- | ------ | ------- | ------ | ------ | ------ | ------ | ----- | ------ | -------- | ------ |
| Wandering Eye  | Probe     | 1.1 h    | 100    | 90      | 25     | 1      | 0      | 10     | 9,000 | 0      | 0        | 0      |
| Stinger        | Fighter   | 2.7 h    | 83     | 75      | 55     | 68     | 0      | 205    | 100   | 44     | 0        | 0      |
| Star Mantis    | Fighter   | 29 days  | 265    | 240     | 125    | 165    | 0      | 485    | 100   | 110    | 0        | 0      |
| Solar Hornet   | Fighter   | 80 days  | 850    | 765     | 265    | 440    | 0      | 1,350  | 100   | 255    | 0        | 0      |
| Star Predator  | Cruiser   | 12 days  | 1,300  | 1,150   | 440    | 430    | 0      | 1,300  | 1,400 | 640    | 0        | 19     |
| Alpha Predator | Cruiser   | 57 days  | 3,950  | 3,550   | 990    | 1,250  | 0      | 3,650  | 1,400 | 1,600  | 0        | 48     |
| Star Jellyfish | Frigate   | 6.0 h    | 1,100  | 990     | 415    | 290    | 0      | 1,100  | 1,000 | 320    | 9        | 22     |
| Star Nautilus  | Frigate   | 16 days  | 2,950  | 2,650   | 990    | 735    | 0      | 2,700  | 1,000 | 820    | 23       | 57     |
| Star Kraken    | Frigate   | 79 days  | 11,000 | 9,900   | 2,750  | 2,600  | 0      | 9,650  | 1,000 | 2,550  | 70       | 175    |
| Behemoth       | Destroyer | 19 days  | 6,000  | 5,400   | 2,000  | 2,600  | 0      | 7,750  | 600   | 1,700  | 0        | 0      |
| Sun Eater      | Destroyer | 87 days  | 20,000 | 18,000  | 4,950  | 8,200  | 0      | 25,000 | 600   | 4,750  | 0        | 0      |
| Wandering Nest | Carrier   | 16 days  | 4,950  | 4,450   | 1,650  | 160    | 0      | 1,950  | 800   | 3,800  | 125      | 190    |
| Great Nest     | Carrier   | 73 days  | 17,500 | 16,000  | 4,400  | 550    | 0      | 6,600  | 800   | 11,500 | 365      | 565    |
| Living World   | Station   | 134 days | 52,000 | 47,000  | 13,000 | 18,500 | 0      | 75,000 | 300   | 4,750  | 145      | 285    |

| Troop or defense | Kind            | Unlocked | Metal | Seconds | Attack | Shield | Health | Ability |
| ---------------- | --------------- | -------- | ----- | ------- | ------ | ------ | ------ | ------- |
| Fotox Larva      | Troop           | 2.2 h    | 35    | 90      | 13     | 0      | 17     | –       |
| Fotox Warrior    | Troop           | 19 days  | 150   | 220     | 26     | 0      | 30     | –       |
| Fotox Titan      | Troop           | 93 days  | 300   | 420     | 44     | 0      | 44     | –       |
| Venomous Spines  | Ground defense  | 1.5 h    | 180   | 80      | 42     | 0      | 130    | –       |
| Earth Maw        | Ground defense  | 16 days  | 1,100 | 500     | 105    | 0      | 370    | –       |
| Explosive Spores | Orbital defense | 1.5 h    | 270   | 120     | 160    | 0      | 440    | –       |
| Solar Flower     | Orbital defense | 16 days  | 1,350 | 600     | 700    | 0      | 2,000  | –       |

| Hero               | Kind    | Unlocked | Metal  | Energy | Attack | Shield | Health  | Bonus                                                     |
| ------------------ | ------- | -------- | ------ | ------ | ------ | ------ | ------- | --------------------------------------------------------- |
| Xal, the Firstborn | Troop   | 29.7 h   | 1,100  | 0      | 130    | 0      | 310     | +20% troop health                                         |
| Matriarch Nhea     | Troop   | 34 days  | 3,000  | 0      | 210    | 0      | 760     | +20% population, +10% troop health recovery               |
| Leviathan          | Frigate | 27 days  | 20,000 | 3,500  | 5,550  | 0      | 20,500  | +10% ship health, +10% hull recovery                      |
| Living Aurora      | Station | 134 days | 90,000 | 14,000 | 30,000 | 0      | 120,000 | +5% ship attack, +10% hull recovery, sees invisible units |

### Ghosts

**Spirits** with strong shields, little health and invisible ships, the fastest of all. They carry little cargo and few troops. Weak against
shield piercing.

| Ship               | Kind      | Unlocked | Metal  | Seconds | Energy | Attack | Shield | Health | Speed  | Cargo  | Fighters | Troops |
| ------------------ | --------- | -------- | ------ | ------- | ------ | ------ | ------ | ------ | ------ | ------ | -------- | ------ |
| Will-o'-the-Wisp   | Probe     | 0.9 h    | 100    | 90      | 25     | 1      | 0      | 10     | 13,000 | 0      | 0        | 0      |
| Anima              | Fighter   | 2.6 h    | 75     | 75      | 50     | 69     | 115    | 94     | 130    | 47     | 0        | 0      |
| Phantom Fighter    | Fighter   | 27 days  | 240    | 240     | 115    | 185    | 310    | 255    | 130    | 125    | 0        | 0      |
| Apparition Fighter | Fighter   | 73 days  | 770    | 770     | 240    | 480    | 795    | 650    | 130    | 325    | 0        | 0      |
| Gloom Cruiser      | Cruiser   | 11 days  | 1,200  | 1,200   | 400    | 470    | 775    | 635    | 1,820  | 695    | 0        | 10     |
| Eclipse Cruiser    | Cruiser   | 54 days  | 3,600  | 3,600   | 900    | 1,300  | 2,150  | 1,750  | 1,820  | 1,950  | 0        | 29     |
| Mist Frigate       | Frigate   | 6.9 h    | 1,000  | 1,000   | 375    | 310    | 630    | 515    | 1,300  | 320    | 4        | 11     |
| Penumbra Frigate   | Frigate   | 16 days  | 2,700  | 2,700   | 900    | 870    | 1,750  | 1,450  | 1,300  | 895    | 12       | 31     |
| Twilight Frigate   | Frigate   | 70 days  | 10,000 | 10,000  | 2,500  | 3,000  | 6,000  | 4,950  | 1,300  | 3,050  | 42       | 105    |
| Torment Destroyer  | Destroyer | 18 days  | 5,400  | 5,400   | 1,800  | 2,750  | 4,600  | 3,750  | 780    | 1,850  | 0        | 0      |
| Abyss Destroyer    | Destroyer | 77 days  | 18,000 | 18,000  | 4,500  | 8,500  | 14,000 | 11,500 | 780    | 5,700  | 0        | 0      |
| Crypt Carrier      | Carrier   | 16 days  | 4,500  | 4,500   | 1,500  | 225    | 1,450  | 1,200  | 1,040  | 4,150  | 67       | 105    |
| Catacomb Carrier   | Carrier   | 68 days  | 16,000 | 16,000  | 4,000  | 735    | 4,850  | 3,950  | 1,040  | 13,500 | 220      | 340    |
| Star Mausoleum     | Station   | 119 days | 48,000 | 48,000  | 12,000 | 21,500 | 46,500 | 38,000 | 390    | 5,850  | 88       | 175    |

| Troop or defense | Kind            | Unlocked | Metal | Seconds | Attack | Shield | Health | Ability |
| ---------------- | --------------- | -------- | ----- | ------- | ------ | ------ | ------ | ------- |
| Shade            | Troop           | 2.4 h    | 25    | 75      | 9      | 8      | 4      | –       |
| Ghost Stalker    | Troop           | 13 days  | 110   | 190     | 18     | 17     | 9      | –       |
| Soul Reaper      | Troop           | 89 days  | 250   | 400     | 34     | 28     | 16     | –       |
| Spectral Trap    | Ground defense  | 1.5 h    | 190   | 95      | 42     | 80     | 55     | –       |
| Cursed Beacon    | Orbital defense | 1.5 h    | 290   | 145     | 165    | 290    | 190    | –       |
| Dark Prism       | Orbital defense | 16 days  | 1,450 | 720     | 730    | 1,250  | 850    | –       |

| Hero            | Kind      | Unlocked | Metal  | Energy | Attack | Shield | Health | Bonus                                                             |
| --------------- | --------- | -------- | ------ | ------ | ------ | ------ | ------ | ----------------------------------------------------------------- |
| Whisper         | Troop     | 34.9 h   | 1,000  | 0      | 110    | 85     | 190    | +20% troop shields                                                |
| The Veiled Lady | Troop     | 28 days  | 3,000  | 0      | 220    | 88     | 560    | +15% troop shields, +20% troop shield recovery, +15% troop attack |
| Banshee         | Frigate   | 20.5 h   | 3,500  | 700    | 780    | 1,600  | 1,300  | +10% ship speed                                                   |
| Requiem         | Destroyer | 29 days  | 20,000 | 3,500  | 10,000 | 17,000 | 14,000 | +10% ship shields, +15% ship shield recovery                      |
| Necropolis      | Station   | 124 days | 90,000 | 13,000 | 41,500 | 92,000 | 75,500 | +10% ship attack, +10% energy, +10% ship shields                  |

## Needed in the engine first

1. ✅ Add `TROOPS_POPULATION_BONUS` and `FLEET_ENERGY_BONUS` to `BonusModel`. The database dropped them.
2. The energy of defenses and troop heroes is taken from the fleet, but it is not checked when they are built. The new
   ones cost 0. The units that keep an energy cost, like the Sandworm, still have the problem.
3. ✅ Group regeneration of the organic ships.
4. ✅ Airborne troops: they fire from round 1 when they land. Imperial Paratroopers, Corsairs, Marcus Varn, Boba Fett and
   Toruk Makto.

## Pending

1. The images of the units, heroes and researches, in another pull request.
2. The owner reviews the units of the cyborgs, fotox and ghosts, and the new ones of the humans and pirates.
3. The balance after playing the alpha.

The names of units and researches cannot be repeated between races.

## Open decisions

1. The humans start with 15 of population (+50%). Is that the extra population, or also add a bonus? _Today: only the 15._
2. ✅ Which troops are airborne, and their price: decided by the owner, see above.
3. Pirates have a battle station in the mid game with a hero, Libertalia. _Added as a proposal, to be confirmed._

## Tests

For each race: valid content and translations in both languages, every image exists, all
requirements can be reached, and a new player can research, build, explore and colonize.
