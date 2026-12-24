# 4. Initial garrisons

Every planet starts with neutral units, so the first player with a ship and a troop can no longer
take it without a fight.

## Decided

- **All** planets have a garrison, special or not.
- Its size is random: between 30 and 200 troops, and between 30 and 50 fighters.
- It is only meant for the early game and is created once, in the migration that creates the
  universe.

## Today

- Neutral planets are empty and hold between 100 and 10,000 resources.
- Units without a player already work in battles and exploration reports. They appear as `NPC #1`
  and are used for deleted players.
- `PlayerUnits.player` is required in the model, so a garrison without a player cannot be created yet.
- Migrations run in this order: planets, researches, units, races. The garrison needs the units, so
  it must be created after them.

## How hard is it?

Simulated with the current combat code: a garrison of pirate cadets and scrap fighters against a
pirate player with only the researches needed to build and support that fleet. Each cell is 20 battles.

| Attacker                    | Researches | Units  | Beats 30 troops + 30 fighters | Beats 200 troops + 50 fighters |
| --------------------------- | ---------- | ------ | ----------------------------- | ------------------------------ |
| 1 cruiser + 7 cadets        | 36,888     | 1,075  | 0 of 20                       | 0 of 20                        |
| 5 cruisers + 35 cadets      | 36,888     | 5,375  | 3 of 20                       | 0 of 20                        |
| 10 cruisers + 70 cadets     | 37,513     | 10,750 | 19 of 20                      | 7 of 20                        |
| 15 cruisers + 105 cadets    | 41,563     | 16,125 | 20 of 20                      | 20 of 20                       |
| 10 brigantines + 200 cadets | 45,013     | 33,000 | 20 of 20                      | 0 of 20                        |

"Researches" and "Units" are their cost in resources. The first row is the minimum fleet that can
colonize an empty planet today.

A new player has 10,000 resources and produces 1 per second. Without counting the mining
research or loot, collecting the rest takes about:

- **8 hours** for the first colony today.
- **11 hours** with the smallest garrison.
- **13 hours** with the largest one.

Most of that time comes from the researches of the cruiser, not from the garrison. Confirm that
this is the intended pace for the alpha.

## Consequences

- **Home planets.** New players get a random neutral planet. Its garrison must be removed at that
  moment, or they would start with enemies at home.
- **Colonization and conquest** need no new rules. Both already require defeating the troops of others.
- **Points.** Destroying neutral units gives battle points, as any other unit. The garrisons do not
  come back, so this source is limited.
- **Loot.** Attacking neutral planets for their resources now requires winning a battle.
- **Exploration reports** show the garrison, which makes exploring first useful.
- **Deploying** at a neutral planet still does not cause a battle.
- **Who fires first.** On a neutral planet, troops that were already there control the surface and
  fire from the first round, but only if they have an arrival date. The simulation assumes they do.
- **Logs.** The engine writes a warning every time it loads units without a player, because today it
  is unusual. It would be constant with a garrison on every planet.

## Open decisions

1. Which units form the garrison? Only pirate units exist today. _Recommendation: the basic
   troop and fighter of one race, or neutral units created for this._
2. Are all sizes equally likely? _Recommendation: yes for the alpha._
3. Do special planets have the same garrison or a stronger one?
4. Is the same garrison fair for every race? Check it when their [content](08-races-content.md) exists.

## Tests

Sizes within the range; every planet has one; home planets are cleaned; battle, colonization and
conquest against it; no perks or messages for a missing player; reports; creation time of the universe.
