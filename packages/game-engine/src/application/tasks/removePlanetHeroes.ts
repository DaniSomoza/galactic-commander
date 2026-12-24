import updatePerks from '../engine/updatePerks'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'

// Whoever loses a special planet also loses its heroes and their bonuses, wherever they are.
// Its other units are kept. These heroes are troops, so a fleet keeps its capacity and its ships
// and continues as planned. Returns the planets that they leave, whose conquests may have ended.
export default async function removePlanetHeroes(
  planet: IPlanetDocument,
  playerId: string,
  second: number
): Promise<string[]> {
  if (!planet.isSpecial) {
    return []
  }
  const heroes = await unitRepository.findHeroes(planet.units.map((unit) => String(unit._id)))

  const surfaces = await playerUnitsRepository.removeUnits(playerId, heroes)
  const orbits = await fleetRepository.removeUnits(playerId, heroes)
  await updatePerks(playerId, new Set(heroes), second)

  return [...new Set([...surfaces, ...orbits])]
}
