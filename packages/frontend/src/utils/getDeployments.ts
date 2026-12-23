import { PlayerType } from 'game-api-microservice/src/types/Player'
import { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import { PlanetType } from 'game-api-microservice/src/types/Planet'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

export type Deployment = {
  planet: PlanetType
  units: FleetUnitsType[]
  // only fleets in orbit carry resources; units on the surface carry none
  cargo?: number
}

// Units of the player away from its planets: fleets in orbit and units left on the surface.
function getDeployments(player: PlayerType): Deployment[] {
  const orbits = (player.fleets ?? [])
    .filter((fleet) => fleet.isStationed)
    .map((fleet) => ({ planet: fleet.toPlanet, units: fleet.units, cargo: fleet.resources }))

  const surfaces = player.units
    .filter(
      ({ planet, units }) =>
        units.some(({ amount }) => amount > 0) &&
        !player.planets.colonies.some((colony) => isPlanetCoordinates(colony, planet.coordinates))
    )
    .map(({ planet, units }) => ({ planet, units }))

  return [...orbits, ...surfaces]
}

export default getDeployments
