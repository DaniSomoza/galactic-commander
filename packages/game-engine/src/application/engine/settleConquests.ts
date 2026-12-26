import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import {
  cancelInterruptedConquests,
  ConquestLanding,
  findConquest,
  finishConquest,
  loadConquestContext,
  startConquests
} from '../tasks/conquest'
import { HeroDeparture } from '../tasks/removePlanetHeroes'
import settleHeroDepartures from '../tasks/settleHeroDepartures'
import { battleSurvivors, PlanetBattle } from './planetBattle'
import { ConquestTask, PlanetVisit } from './planetVisits'

// Runs after every battle and mission of the second. The final battle decides the expired
// conquests. Who stays on the planet decides which others continue or start.
export default async function settleConquests(
  visits: PlanetVisit[],
  landingsByPlanetId: Map<string, ConquestLanding[]>,
  battles: Map<string, PlanetBattle>,
  second: number
) {
  if (!visits.length) {
    return
  }
  // Read again: missions may have changed the owner and the stock.
  const planets = await planetRepository.findPlanetsByIds(visits.map(({ planetId }) => planetId))
  const planetsById = new Map(planets.map((planet) => [String(planet._id), planet]))
  // The survivors that went home are not on the planets, but their sides are still needed.
  const combatants = [...battles.values()].flatMap(({ sides }) => [
    ...sides.playerIdByName.values()
  ])
  const landings = [...landingsByPlanetId.values()].flat()
  const context = await loadConquestContext(planets, landings, combatants)

  // They all started in the same second. The fleet that was sent first gets the last planet slot.
  const expiries = visits.flatMap(({ expiring }) => expiring).sort(bySendOrder)
  const heroDepartures: HeroDeparture[] = []
  for (const task of expiries) {
    const planet = planetsById.get(task.data.planetId.toLowerCase())!
    const battle = battles.get(String(planet._id))!
    const conquest = findConquest(planet, String(task._id))!
    heroDepartures.push(
      ...(await finishConquest(planet, conquest, battleSurvivors(battle), context, second))
    )
  }

  for (const { planetId, planet: opening } of visits) {
    const planet = planetsById.get(planetId)!
    await cancelInterruptedConquests(planet, context, second)
    // Includes the conquests that have just ended: their side cannot restart them in this second.
    const sidesAtOpening = opening.conquests.map(({ playerId }) => context.sideOf(playerId))
    const landings = landingsByPlanetId.get(planetId) ?? []
    await startConquests(planet, landings, context, second, sidesAtOpening)
    await planet.save()
  }

  await settleHeroDepartures(heroDepartures, second)
}

// The parent is the arrival task, created when the fleet departs.
function bySendOrder(a: ConquestTask, b: ConquestTask) {
  return String(a.parentTaskId) < String(b.parentTaskId) ? -1 : 1
}
