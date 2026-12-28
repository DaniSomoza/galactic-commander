import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import { landOrbit } from './fleetStation'
import releasePlanet from './releasePlanet'

type Transfer = {
  planet: IPlanetDocument
  previousOwner: FlightPlayer | null
  newOwner: FlightPlayer
  second: number
}

// The caller has already produced for the previous owner, or for the neutral planet.
// Returns the planets that its heroes left.
export default async function transferPlanet({
  planet,
  previousOwner,
  newOwner,
  second
}: Transfer) {
  const heroDepartures = await releasePlanet(planet, previousOwner, second)

  const newOwnerId = String(newOwner._id)
  planet.ownerId = newOwnerId
  planet.colonizedAt = second
  planet.lastResourceProductionTime = second
  await PlayerModel.updateOne(
    { _id: newOwnerId },
    { $addToSet: { 'planets.colonies': planet._id } }
  )
  await landOrbit(planet, newOwnerId, second)
  await planet.save()
  return heroDepartures
}
