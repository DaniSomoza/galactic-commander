import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { landOrbit, station } from './fleetStation'

type Transfer = {
  planet: IPlanetDocument
  previousOwner: FlightPlayer | null
  newOwner: FlightPlayer
  second: number
}

// The stock stays on the planet. The caller has already produced for the previous owner.
export default async function transferPlanet(transfer: Transfer) {
  const { planet, newOwner, second } = transfer
  const previousOwnerId = planet.ownerId
  const newOwnerId = String(newOwner._id)
  planet.ownerId = newOwnerId
  planet.colonizedAt = second
  planet.lastResourceProductionTime = second
  clearBuilds(planet)

  if (previousOwnerId) {
    await PlayerModel.updateOne(
      { _id: previousOwnerId },
      { $pull: { 'planets.colonies': planet._id } }
    )
    await moveShipsToOrbit(transfer, previousOwnerId)
  }
  await PlayerModel.updateOne(
    { _id: newOwnerId },
    { $addToSet: { 'planets.colonies': planet._id } }
  )
  await landOrbit(planet, newOwnerId, second)
  await planet.save()
}

// The pending finish tasks of these builds are rejected when they expire.
// TODO: once builds can be cancelled, cancel them here and return their cost to the planet.
// Otherwise the owner can empty the planet by ordering builds before losing it.
function clearBuilds({ unitBuild }: IPlanetDocument) {
  for (const builds of [unitBuild.troops, unitBuild.spaceships, unitBuild.defenses]) {
    builds.activeBuild = undefined
    builds.queue = []
  }
}

// Only the owner keeps ships on the surface.
async function moveShipsToOrbit({ planet, previousOwner, second }: Transfer, playerId: string) {
  const surface = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    playerId,
    String(planet._id)
  )
  const ships = surface?.units.filter(({ unit, amount }) => unit.type === 'SPACESHIP' && amount > 0)
  if (!surface || !ships?.length) {
    return
  }
  surface.units = surface.units.filter((entry) => !ships.includes(entry))
  await surface.save()
  const fleet = new FleetModel({
    playerId,
    units: ships,
    resources: 0,
    fromPlanet: planet,
    toPlanet: planet,
    startedAt: second,
    arriveAt: second,
    duration: 0,
    stationedAt: surface.stationedAt,
    fleetType: 'DEPLOY_FLEET_TYPE'
  })
  await station(fleet, planet, previousOwner, second)
}
