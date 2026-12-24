import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import {
  cancelInterruptedConquests,
  ConquestLanding,
  findConquest,
  finishConquest,
  loadConquestContext,
  startConquests
} from '../tasks/conquest'
import { PlanetVisit } from './planetVisits'

// Runs after every battle and mission of the second, so it sees who stays on each planet.
export default async function settleConquests(
  visits: PlanetVisit[],
  landingsByPlanetId: Map<string, ConquestLanding[]>,
  second: number
) {
  if (!visits.length) {
    return
  }
  // Read again: missions may have changed the owner and the stock.
  const planets = await planetRepository.findPlanetsByIds(visits.map(({ planetId }) => planetId))
  const planetsById = new Map(planets.map((planet) => [String(planet._id), planet]))
  const context = await loadConquestContext(planets, [...landingsByPlanetId.values()].flat())

  for (const { planetId, planet: opening, expiring } of visits) {
    const planet = planetsById.get(planetId)!
    for (const task of expiring) {
      const conquest = findConquest(planet, String(task._id))!
      await finishConquest(planet, conquest, context, second)
    }
    await cancelInterruptedConquests(planet, context, second)
    // A side cannot replace in the same second a conquest that has just ended.
    const sidesAtOpening = opening.conquests.map(({ playerId }) => context.sideOf(playerId))
    const landings = landingsByPlanetId.get(planetId) ?? []
    await startConquests(planet, landings, context, second, sidesAtOpening)
    await planet.save()
  }
}
