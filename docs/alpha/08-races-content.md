# 8. Content of the other six races

The alpha will have the seven races. Only the pirates can be played today.

## Decided

- The seven races are available in the alpha.

## Today

- Cyborgs, elders, fotox, ghosts, humans and saurians have **no researches and no units**. They can
  be chosen when creating a player, who then cannot build, research or explore anything.
- The pirates are the reference: 19 researches, 7 troops (4 of them heroes), 9 ships (3 of them heroes) and
  1 defense.
- Images: the pirates have everything. The humans have 8 research images. The others have none, not
  even for the race.
- `docs/game.md` lists the limits and bonuses of each race. Humans and saurians have no bonus.

## Work per race

1. The owner defines its identity, researches, units, heroes and their values.
2. Names and descriptions in English and Spanish.
3. Images of the race, researches and units.
4. The content in `assets/`, without new code. If a race needs a new mechanic, it goes in another
   pull request first.
5. A balance check against the pirates and the [initial garrisons](../game.md#initial-garrisons) with the simulator.

Every race needs at least: a probe, a ship with troop capacity, a troop, and the researches of fleet energy
and troop population. Without them it cannot explore or colonize.
Compare also how long each race needs for its first colony. For the pirates it is about 8 hours.

## Edge cases

- **Bonuses without effect.** The game does not use `FLEET_CAPTURE_BONUS` (pirates) or
  `STEALTH_FLEETS_BONUS` (ghosts). Those races would play without part of their advantage.
- **Organic ships.** Their regeneration (fotox) already works in battles.
- **Unique names.** Units and researches are identified by name in several places, so the names cannot be
  repeated between races.
- **Tests and simulator.** They only use pirate content today.
- **Unfinished races.** Until a race has content, it should not be possible to choose it.

## Open decisions

1. The complete design of each race. Nothing has been assumed here.
2. In which order are they made? _Recommendation: humans first, as they already have some images._
3. If one is not ready in time, does the alpha wait or start without it? _Recommendation: start
   without it and block its selection in the API and the interface._
4. What do the humans and saurians have as their bonus?
5. Are the capture of units and stealth implemented for the alpha, or are those bonuses changed?

## Tests

For each race: valid content and translations in both languages, every image exists, all
requirements can be reached, and a new player can research, build, explore and colonize.
