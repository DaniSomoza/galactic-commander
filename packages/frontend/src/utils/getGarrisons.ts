import { PlayerType } from 'game-api-microservice/src/types/Player'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

// Units of the player on its own planets. Planets without units are left out.
function getGarrisons(player: PlayerType) {
  // the principal planet is the first one, as in PlanetsBar
  const planets = [...player.planets.colonies].sort(
    (a, b) => Number(b.isPrincipal) - Number(a.isPrincipal)
  )

  return planets.flatMap((planet) => {
    const garrison = player.units.find((units) =>
      isPlanetCoordinates(units.planet, planet.coordinates)
    )
    const units = garrison?.units.filter(({ amount }) => amount > 0) ?? []

    return units.length > 0 ? [{ planet, units }] : []
  })
}

export default getGarrisons
