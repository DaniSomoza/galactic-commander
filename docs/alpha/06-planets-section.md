# 6. Planets section

A new section that lists the planets explored by the player, so they do not have to look for them
system by system.

## Decided

- Tabs or similar for special, enemy, neutral, own and allied planets.
- Each planet can look as in Galaxies, with buttons such as explore or send fleet.

The original idea joined this with automatic exploration. They are two features here because each
one is useful alone and can be reviewed separately.

## Today

- Galaxies only shows one system at a time (12 planets).
- `Planet.exploredBy` stores who explored each planet. It has no index.
- `cleanPlanetFields` hides unexplored planets and foreign resources and queues. Galaxies shows the
  current owner of an explored planet, not the one at the time of exploring it.
- `PlanetCard` and the buttons of Galaxies can be reused.

## Proposal

- A paginated endpoint that filters by tab and returns only planets explored by the session player,
  through `cleanPlanetFields`.
- Enemy means owned by a player of another side. Allied means owned by another member of the alliance.
- Extract the planet with its buttons from `GameGalaxiesPage` and use it in both pages.
- The button to [abandon](../game.md#abandoning-a-planet) appears on own colonies. Today it is in the image of the
  selected planet.

## Edge cases

- **Special planets** also belong to one of the other tabs, so they appear twice.
- **Changes of owner or alliance** move planets between tabs. The data must be refreshed.
- **Many planets.** A player can explore 2,880, so the list needs pages and must not load every image.
- **Fog of war.** The total number of special planets must not be shown, as it reveals how many remain.
- **Conquests** are shown on each planet as in Galaxies.

## Open decisions

1. Is it correct that special planets appear in two tabs?
2. In which order are they listed? _Recommendation: by coordinates._
3. Should it have search or more filters, such as resource quality?
4. Should each planet show the date of the last exploration or a link to its report?

## Tests

Each tab; an unexplored planet never appears, including special ones; no foreign resources, queues
or units; pages; changes of owner and alliance; without session; buttons.
