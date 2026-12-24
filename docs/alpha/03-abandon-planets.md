# 3. Abandon planets

The owner gives up a colony. The planet becomes neutral and its slot is free again.

## Decided

- The ships on the surface move to orbit.
- The troops stay on the surface and still belong to the player, who can collect them.
- The defenses are destroyed.

## Today

- A player loses a planet only through a conquest, in `transferPlanet`. It cancels the builds,
  empties the queues, removes the colony and moves the ships to orbit.
- Players can already have troops on planets that are not theirs, and collect them with a fleet.
- `ownerId: null` is a neutral planet, which anyone who explored it can colonize.
- The planet limit includes the principal planet.

## Proposal

- A new task with the planet. The API checks the owner and the engine checks it again.
- Share the steps of `transferPlanet` that release the previous owner instead of repeating them.
- The stock stays on the planet with the cost of the active builds, as in a conquest.
- The interface asks for confirmation and lists what is lost: stock, defenses and builds.

## Edge cases

- **Ships that do not fit in orbit.** Fighters without a berth stay on the surface, as in a conquest.
- **Fleets that were returning** to the planet stay in orbit there. This rule already exists.
- **Troops left behind** fight if someone attacks or colonizes the planet.
- **Active conquests by other players** continue against a neutral planet, which is already allowed.
- **Researches** are paid from the principal planet, so abandoning a colony does not affect them.
- **Selected planet.** The interface already goes back to the principal planet.
- **Production** must be calculated until that second before removing the owner.
- **Colonize it again.** Possible, with a fleet and a free slot, like any neutral planet.
- **Special planets** also lose their hero and bonuses. See [special planets](05-special-planets.md).

## Open decisions

1. Can the principal planet be abandoned? _Recommendation: no. Researches are paid from it and it
   cannot be conquered either._
2. Can a planet be abandoned while someone is conquering it? _Recommendation: yes. The conqueror
   still needs to win the final battle against whoever is there._
3. If an attack arrives in the same second, what goes first? _Recommendation: the battle. Otherwise
   the owner could save the ships at the last moment._
4. Can it be scheduled? _Recommendation: yes, like the other orders of the game._

## Tests

Ships, troops, fighters and defenses; stock and builds; free slot; principal planet; planet of
another player; repeated order; active conquest; attack in the same second; returning fleet;
new owner; rollback.
