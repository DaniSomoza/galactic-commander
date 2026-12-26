import updatePerks from '../engine/updatePerks'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'
import { refitFlights } from './refitFleets'

// A planet that a lost hero has left. The orbit is present if it lost a hero ship.
export type HeroDeparture = { planetId: string; orbitId?: string }

// Whoever loses a special planet also loses its heroes and their bonuses, wherever they are.
// Its other units are kept. Returns the planets that the heroes leave, for settleHeroDepartures.
export default async function removePlanetHeroes(
  planet: IPlanetDocument,
  playerId: string,
  second: number
): Promise<HeroDeparture[]> {
  if (!planet.isSpecial) {
    return []
  }
  const heroes = await unitRepository.findHeroes(planet.units.map((unit) => String(unit._id)))

  const surfaces = await playerUnitsRepository.removeUnits(playerId, heroes)
  const fleets = await fleetRepository.removeUnits(playerId, heroes)
  await updatePerks(playerId, new Set(heroes), second)

  const withoutShip = fleets.filter(({ hasLostShip }) => hasLostShip)
  await refitFlights(
    withoutShip.filter(({ isStationed }) => !isStationed).map(({ fleetId }) => fleetId),
    second
  )
  return [
    ...surfaces.map((planetId) => ({ planetId })),
    ...fleets
      .filter(({ isPresent }) => isPresent)
      .map(({ planetId, fleetId, isStationed, hasLostShip }) => ({
        planetId,
        ...(isStationed && hasLostShip ? { orbitId: fleetId } : {})
      }))
  ]
}
