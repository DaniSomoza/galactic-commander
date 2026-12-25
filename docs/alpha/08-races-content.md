# 8. Content of the races

The alpha has five races: **pirates** (done), **humans**, **cyborgs**, **fotox** and **ghosts**.

## Decided

- Saurians and elders are not in the alpha. The race selector shows them disabled and the API rejects them.
- Humans, cyborgs, fotox and ghosts can be chosen even while they have no content.
- All the units are designed again from zero, also the pirate ones. The old values were only examples.
- A unit is balanced with everything: attack, life, speed, capacities, abilities, metal, build time and, above all, energy.
- Each race unlocks units and heroes in the early, mid and late game. Some races are better in one phase, but all stay competitive.
- **Only heroes give bonuses.** Each race has its own heroes, and some are better than others.
- The ghosts start with 110 of energy and 15 of population.
- The humans get +2 fleets, +10% ship shields and more population.
- The regeneration of the fotox recovers each round a part of the hull lost by the whole group, so ships can come
  back. It is a separate task, and its numbers are not decided.
- Stealth fleets and [capturing units](../roadmap.md#capture-units) have their own pull requests. The bonuses of the ghosts and pirates stay.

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
- Today an organic ship loses its shield and only one ship per group regenerates. In large fleets it is a penalty.
- Troops use one place of the population, and one seat, whether they are weak or strong.

## Criteria for the units

**1. Every unit has a budget of points, and its energy decides how many.**

`points = (√(attack × (shield + health)) + 20 × fighter seats + 5 × troop seats + cargo / 20) × speed factor`

The speed factor is `(speed / 1000)^0.2`: a ship that is twice as fast has 13% less for the rest. Fighters use 0.9,
because they need a carrier to travel.

**2. The phase decides the price.** Late units are better for the same energy, and early units for the same metal.
So early units are still useful to replace losses.

| Phase | Research level | Points per energy | Metal per energy |
| ----- | -------------- | ----------------- | ---------------- |
| Early | 1 – 3          | 1.6               | 1.5              |
| Mid   | 10 – 12        | 2.0               | 2.5              |
| Late  | 13 – 15        | 2.4               | 4.0              |

The levels are only a guide: what matters is **when** a player unlocks the unit.

| Phase | Decided by the owner                       |
| ----- | ------------------------------------------ |
| Early | The first day, after a few hours           |
| Mid   | About two weeks, always in the first month |
| Late  | About three months                         |

All the researches take 10 times longer than before to get these times. The first day changes little, because it was
limited by the metal. Estimated times of the troops (weapons / shields / health / population / training):

| Troop                                 | Levels                 | Only troops | Average player | All the researches equal |
| ------------------------------------- | ---------------------- | ----------- | -------------- | ------------------------ |
| Imperial Recruit                      | 1 / 1 / 2 / 3 / 2      | 1.3 hours   | 2.6 hours      | 5.3 hours                |
| Imperial Probe (its own researches)   | –                      | 42 minutes  | 1.1 hours      | 3.1 hours                |
| Imperial Fighter (its own researches) | –                      | 1.5 hours   | 2.7 hours      | 6.2 hours                |
| Imperial Frigate (its own researches) | –                      | 3.6 hours   | 6.9 hours      | 13.8 hours               |
| Captain Aurelio Kane                  | 5 / 4 / 5 / 6 / 6      | 15 hours    | 32 hours       | 2 days                   |
| Imperial Infantry                     | 10 / 10 / 11 / 10 / 10 | 7 days      | 13 days        | 25 days                  |
| Captain Marcus Varn                   | 12 / 11 / 12 / 11 / 11 | 14 days     | 29 days        | 58 days                  |
| Imperial Heavy Infantry               | 14 / 14 / 14 / 14 / 13 | 44 days     | 83 days        | 161 days                 |
| Pirate Cadet                          | 4 / 2 / 3 / 1 / 1      | 2.5 hours   | 5.8 hours      | 13 hours                 |
| Pirate Officer                        | 12 / 11 / 11 / 10 / 8  | 11 days     | 26 days        | 44 days                  |
| Pirate Corsair                        | 15 / 14 / 12 / 11 / 8  | 42 days     | 89 days        | 215 days                 |

They assume 4 planets after 25 days, half of the metal for research, and a research running 80–95% of the time.

**3. Build time:** one second per metal, the same speed at which a planet produces it. Orbital and ground defenses
take half.

**4. The role decides where the points go.**

| Role           | Points in combat | Attack : life | Speed | The rest goes to                    |
| -------------- | ---------------- | ------------- | ----- | ----------------------------------- |
| Fighter        | 97%              | 1 : 2.5       | 100   | A little cargo                      |
| Cruiser        | 85%              | 1 : 3         | 1,400 | Troops and cargo. Can attack troops |
| Frigate        | 65%              | 1 : 4         | 1,000 | A bit of everything                 |
| Destroyer      | 97%              | 1 : 3         | 600   | A little cargo                      |
| Carrier        | 15%              | 1 : 12        | 800   | Fighters, then troops               |
| Battle station | 90%              | 1 : 4         | 300   | Fighters and troops                 |

**5. Abilities are paid with combat points:** piercing 10%, invisible 5%. Airborne has no price until it works.

**6. Each race changes the budget.** The points of a phase move at most 10%.

| Race    | Early | Mid | Late | Shield | Speed | Metal | Time | Other                                                       |
| ------- | ----- | --- | ---- | ------ | ----- | ----- | ---- | ----------------------------------------------------------- |
| Pirates | +6%   | +4% | +2%  | 7%     | ×1.2  | ×1    | ×1.4 | Cargo ×1.5. One weak ground defense, no orbital defense     |
| Humans  | –3%   | 0   | 0    | 30%    | ×0.8  | ×1    | ×1   | The best defenses                                           |
| Cyborgs | 0     | +3% | +8%  | 10%    | ×1    | ×0.85 | ×0.6 | Half size units. Cruisers and destroyers pierce. Replicants |
| Fotox   | +2%   | –2% | –3%  | 0      | ×1    | ×1    | ×0.9 | Cargo ×0.5. Organic                                         |
| Ghosts  | –3%   | 0   | +3%  | 45%    | ×1.3  | ×1    | ×1   | Invisible. Capacities ×0.6                                  |

**7. Troops** are compared per place of population: about 10, 21 and 40 of power, for 20, 100 and 250 of metal.
The first troops are always better for the same metal and the same training time.
**8. Defenses** use only metal and time. With the same metal as the attacker they lose, but do a lot of damage.

**9. Heroes** have more than twice the points of their energy when they are large, and 1–3 bonuses: about 10% in total
in the early game, 20% in the mid game and 30% in the late game.

Pirates live from capturing units, so a pirate ship must not be better than the same kind of ship of other races with
the same energy. If it is, capturing makes no sense.

The owner can move a unit away from its budget. The Imperial Fighter is as strong as the Pirate Scrap Fighter and costs less,
so it has 2.6 points per energy instead of 1.6. The tables below use the first draft and must be measured again when
all the human units are ready.

### Check of the five races

Mixed fleets without heroes or researches. The number is the difference of fleet left, in favor of the race of the row.

Same energy, in the early / mid / late game:

|             | Pirates         | Humans          | Cyborgs         | Fotox           | Ghosts          |
| ----------- | --------------- | --------------- | --------------- | --------------- | --------------- |
| **Pirates** | –               | +19 / –16 / –26 | +22 / +17 / –22 | –1 / –10 / –27  | +25 / +11 / –21 |
| **Humans**  | –19 / +16 / +26 | –               | +12 / +15 / –7  | –20 / +13 / –4  | +15 / +20 / +16 |
| **Cyborgs** | –23 / –17 / +22 | –12 / –13 / +6  | –               | –25 / –22 / –18 | +8 / +25 / +25  |
| **Fotox**   | 0 / +9 / +26    | +20 / –15 / +9  | +24 / +22 / +18 | –               | +26 / +17 / +18 |
| **Ghosts**  | –25 / –11 / +20 | –15 / –21 / –16 | –7 / –25 / –24  | –26 / –16 / –20 | –               |

With the same **metal**, cyborgs win against everyone, by 31 to 56. That is how a race of cheap units must work: they lose
more ships but replace them sooner. Ghosts are the weakest in a direct battle. They pay for being fast and
invisible, so review them when stealth fleets exist. The fotox are measured with the regeneration of today.

## Humans (draft)

The first race, because it is the closest to the neutral values. Names are provisional.
The humans are an **empire**. Each unit is reviewed with the owner and then added to the game (✅).

| Ship                | Phase | Metal  | Energy | Attack | Shield | Health | Speed | Cargo  | Fighters | Troops |
| ------------------- | ----- | ------ | ------ | ------ | ------ | ------ | ----- | ------ | -------- | ------ |
| Imperial Probe ✅   | Early | 100    | 25     | 1      | 0      | 10     | 8,000 | 0      | 0        | 0      |
| Imperial Fighter ✅ | Early | 75     | 50     | 70     | 30     | 210    | 80    | 50     | 0        | 0      |
| Falcon fighter      | Mid   | 300    | 120    | 170    | 130    | 300    | 80    | 150    | 0        | 0      |
| Valkyrie fighter    | Late  | 1,000  | 250    | 410    | 300    | 720    | 80    | 400    | 0        | 0      |
| Vanguard cruiser    | Mid   | 1,000  | 400    | 400    | 360    | 850    | 1,100 | 1,000  | 0        | 15     |
| Aegis cruiser       | Late  | 3,600  | 900    | 1,050  | 920    | 2,150  | 1,100 | 2,500  | 0        | 40     |
| Imperial Frigate ✅ | Early | 1,000  | 375    | 350    | 300    | 1,000  | 800   | 500    | 10       | 25     |
| Horizon frigate     | Mid   | 2,250  | 900    | 620    | 740    | 1,700  | 800   | 2,500  | 15       | 45     |
| Endeavour frigate   | Late  | 10,000 | 2,500  | 2,050  | 2,450  | 5,700  | 800   | 9,000  | 50       | 150    |
| Hammer destroyer    | Mid   | 4,500  | 1,800  | 2,350  | 2,100  | 4,900  | 480   | 2,000  | 0        | 0      |
| Colossus destroyer  | Late  | 18,000 | 4,500  | 7,000  | 6,300  | 14,500 | 480   | 7,000  | 0        | 0      |
| Atlas carrier       | Mid   | 3,750  | 1,500  | 150    | 500    | 1,200  | 640   | 6,000  | 85       | 170    |
| Olympus carrier     | Late  | 16,000 | 4,000  | 450    | 1,650  | 3,800  | 640   | 18,000 | 270      | 530    |
| Bastion station     | Late  | 48,000 | 12,000 | 17,000 | 21,000 | 49,000 | 240   | 8,000  | 115      | 230    |

| Troop or defense           | Phase | Metal | Seconds | Attack | Shield | Health |
| -------------------------- | ----- | ----- | ------- | ------ | ------ | ------ |
| Imperial Recruit ✅        | Early | 20    | 70      | 8      | 2      | 10     |
| Imperial Infantry ✅       | Mid   | 100   | 180     | 17     | 6      | 20     |
| Imperial Heavy Infantry ✅ | Late  | 250   | 400     | 34     | 9      | 37     |
| Machine gun (ground)       | Early | 200   | 100     | 45     | 45     | 100    |
| Bunker (ground)            | Mid   | 800   | 400     | 100    | 120    | 280    |
| Fortress (ground)          | Late  | 4,000 | 2,000   | 350    | 450    | 1,050  |
| Missiles (orbital)         | Early | 300   | 150     | 100    | 90     | 210    |
| Railgun (orbital)          | Mid   | 1,500 | 750     | 420    | 360    | 840    |
| Ion cannon (orbital)       | Late  | 8,000 | 4,000   | 2,000  | 1,900  | 4,400  |

The 19 human researches are ready. They are like the pirate ones, with small changes of time and cost.

| Hero                    | Phase | Unit            | Metal   | Energy | Attack | Shield | Health  | Bonus                                                 |
| ----------------------- | ----- | --------------- | ------- | ------ | ------ | ------ | ------- | ----------------------------------------------------- |
| Captain Aurelio Kane ✅ | Early | Troop           | 1,000   | 0      | 110    | 50     | 240     | +20% troop training, +10% troop health                |
| Captain Marcus Varn ✅  | Mid   | Troop           | 3,000   | 0      | 220    | 80     | 650     | +20% troop attack, +10% troop health. Pierces shields |
| Explorer flagship       | Mid   | Frigate         | 20,000  | 3,500  | 5,000  | 5,500  | 13,000  | +10% ship shields, +10% ship speed                    |
| Orbital guardian        | Late  | Orbital defense | 50,000  | 0      | 12,000 | 12,000 | 26,000  | +20% defense shields, +10% defense attack             |
| Capital of Earth        | Late  | Battle station  | 120,000 | 15,000 | 40,000 | 48,000 | 112,000 | +10% ship shields, +10% ship health, +1 planet        |

The flagship carries 20 fighters and 60 troops at speed 800. The station carries 150 fighters and 300 troops at speed 240.

An early human fleet (half of the energy in fighters and half in frigates full of recruits) against the
[initial garrisons](../game.md#initial-garrisons), 30 battles each:

| Garrison                   | Energy research 3 | Energy research 4 | Energy research 5 |
| -------------------------- | ----------------- | ----------------- | ----------------- |
| 30 troops and 30 fighters  | Wins, 17% left    | Wins, 72% left    | Wins, 86% left    |
| 115 troops and 40 fighters | Loses             | Wins, 37% left    | Wins, 70% left    |
| 200 troops and 50 fighters | Loses             | Loses             | Wins, 49% left    |

## Needed in the engine first

1. Add `TROOPS_POPULATION_BONUS` and `FLEET_ENERGY_BONUS` to `BonusModel`. Today the database drops them.
2. The energy of defenses and troop heroes is taken from the fleet, but it is not checked when they are built. The new
   ones cost 0. The units that keep an energy cost, like the Sandworm, still have the problem.
3. Group regeneration of the organic ships, before the fotox.
4. Airborne troops, if a race uses them.

## Work per race

1. The owner approves the units, heroes and values, one race at a time.
2. Names and descriptions in English and Spanish.
3. Images of the race, researches and units. The humans have 8 research images. The others have none.
4. The content in `assets/`: researches, units and requirements.
5. The balance check against the other races and the initial garrisons.

The names of units and researches cannot be repeated between races. The battle tests use the current pirate
units, so they must be updated with them.

## Open decisions

1. Is the human draft approved?
2. The humans already start with 15 of population (+50%). Is that the extra population, or also add a bonus?
   _Recommendation: only the 15._
3. Do the cyborgs start with 20 of population instead of 10? A weak droid uses the same place as a strong
   troop, so without it a race of many weak troops always loses. _Recommendation: yes._
4. What do airborne troops do? _Recommendation: they shoot from round 1 when they land._
5. Which race has a battle station before the late game, with a hero? _Recommendation: pirates, with a mid game hero._

## Tests

For each race: valid content and translations in both languages, every image exists, all
requirements can be reached, and a new player can research, build, explore and colonize.
