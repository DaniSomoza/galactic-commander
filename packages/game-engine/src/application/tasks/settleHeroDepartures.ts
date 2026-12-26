import { cancelConquestsOnPlanets } from './conquest'
import { refitOrbits } from './refitFleets'
import { HeroDeparture } from './removePlanetHeroes'

// Runs last, when the other planets of the second are saved: a lost hero can be the only ship of
// an orbit or the only unit of a conquest, on any planet.
export default async function settleHeroDepartures(departures: HeroDeparture[], second: number) {
  await refitOrbits(
    departures.flatMap(({ orbitId }) => orbitId ?? []),
    second
  )
  const planetIds = departures.map(({ planetId }) => planetId)
  await cancelConquestsOnPlanets([...new Set(planetIds)], second)
}
