# 5. Special planets

A small number of planets give unique units and heroes, better than those of any race. They act as
centers of gravity: a reason for players to meet and fight over a few planets of a large universe.

## Decided

- Each special planet has its own name, description and image, and the star icon of the heroes.
- It gives special units, special heroes or both. They are better than those of the races.
- **Losing or abandoning the planet** removes its heroes and its bonuses. The other special units
  already built are kept.
- **A hero lost in the middle of a flight** disappears. Its fighters continue on their own. The
  troops and resources that no longer fit are lost, and so is the whole fleet if no ship remains.
- Their coordinates are random and secret. They are decided in the migration that creates the
  universe, and each player only discovers a special planet by exploring it.
- They always have **100% of resource quality**, so they are also worth it for their production.
- They always have an [initial garrison](../game.md#initial-garrisons), with the amounts of any planet of
  100%: 30 to 200 troops and 30 to 50 fighters.
- Activatable specials are out of scope. `Planet.specials` stays unused.

## Today

- `Planet.isSpecial` and `Planet.units` exist. The units of a planet can already be built there by
  its owner, in the API, the engine and the units pages. No planet has any.
- `assets/units/specials` is empty.
- Special planets are never given as a home planet.
- An unexplored planet already hides that it is special.
- A hero can exist only once per player. Its bonus lasts while the player has it.
- Planets have no description. Their name is random text that is shown without translating it.
- `Planet` is already a valid source of a player bonus, but nothing creates one.

## Proposal

- Define the special planets as content in `assets/`: name, description, image, units and heroes,
  with translation keys. The migration places each one on a random planet.
- Set their quality before `createInitialGarrisons` runs, because the garrison depends on it. The
  initial stock also depends on the quality.
- The secret is only the coordinates. The repository is public, so the list of special planets is not
  secret.
- `releasePlanet` handles the loss of a planet, and both conquest and abandon use it. It finds the
  heroes of that planet on every surface, orbit and flight of the player, removes them, adjusts
  the affected fleets and updates the bonuses.
- Reuse `fitFleet` to calculate what still fits, and `updatePerks` for the bonuses.

## Edge cases

- **Hero on a surface or in orbit.** On a planet, the troops and cargo that no longer fit are left
  there, as today. They are only lost in flight.
- **Fleet with only the hero.** The flight ends, its arrival is cancelled and the cargo is lost.
- **Fighters.** All the current ones can fly alone, but at a speed of 45–50, against 2,000 or more of
  the hero ships. A fighter that cannot fly without a carrier would be lost.
- **Hero in a battle in the same second.** Every battle starts from the state at the beginning of
  that second, so the hero fights and then disappears.
- **Hero as the last unit of a conquest.** Losing it can leave the side without units on another
  planet, which must cancel that conquest too.
- **Hero being built.** The transfer of the planet already cancels its build.
- **Limits.** Losing a bonus can leave the player above the limit of fleets, planets, energy or
  population. Nothing is removed, but nothing new can be started.
- **Recover the planet.** The hero must be built and paid again.
- **New owner.** Can build the hero at once, because the previous one no longer exists.
- **Special units after losing the planet.** They keep fighting and giving their bonus, but no more
  can be built.
- **Alliances.** Allies do not share the units or bonuses of a special planet.
- **Old reports** keep showing the hero, because they are snapshots.
- **Simulator.** It excludes special units today.

## Inconsistencies to know about

- The idea mentions a universe of millions of planets. It has **2,880** today.
- If special planets stay secret, they only attract players after someone finds them. With a few
  testers, that can take a while. The [planets section](06-planets-section.md) and
  [automatic exploration](07-automatic-exploration.md) help.

## Open decisions

1. **The catalogue**: how many special planets, and the name, description, image, units and
   heroes of each. The owner must provide it.
2. Does the planet itself give a bonus to its owner, or do the bonuses come only from its heroes?
3. When a flight loses its hero, does it keep its arrival time? _Recommendation: yes. Recalculating it at the
   speed of the fighters could turn minutes into hours, and it is simpler._
4. Do special units need researches? _Recommendation: no, as each race has different ones._
5. Do they use energy and population like the others? _Recommendation: yes._
6. Are they spread evenly between the galaxies, or completely at random?
7. Does the player get a message when a hero is lost? _Recommendation: yes, with the reason._
8. Should the simulator include special units?

## Tests

Random placement and never as a home; 100% of quality and a garrison on every one; hidden while unexplored; build by the owner only; loss by
conquest and by abandoning, with the hero on a surface, in orbit, outbound, returning, alone, with
fighters, with too many troops and cargo, and in a battle of that second; bonuses; other
conquests cancelled; other special units kept; new owner builds the hero; rollback.
