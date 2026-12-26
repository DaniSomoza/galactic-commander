import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { station } from './fleetStation'
import removePlanetHeroes, { HeroDeparture } from './removePlanetHeroes'

// Every way to lose a planet. Its heroes disappear. It becomes neutral, keeps the stock with the cost of the active
// builds, and the ships of the owner go to orbit. The caller has already produced for the owner
// and saves the planet. Returns the planets that the heroes left.
export default async function releasePlanet(
  planet: IPlanetDocument,
  owner: FlightPlayer | null,
  second: number
): Promise<HeroDeparture[]> {
  const ownerId = planet.ownerId
  if (!ownerId) {
    return []
  }
  planet.ownerId = null
  await cancelBuilds(planet, second)
  await PlayerModel.updateOne({ _id: ownerId }, { $pull: { 'planets.colonies': planet._id } })
  const heroDepartures = await removePlanetHeroes(planet, ownerId, second)
  await moveShipsToOrbit(planet, ownerId, owner, second)
  return heroDepartures
}

// The owner cannot empty the planet by ordering builds before losing it. Queued units are not
// paid yet, so only the active builds return their cost. A build whose finish task is already closed
// is removed without a refund: it was delivered, refunded or rejected before.
async function cancelBuilds(planet: IPlanetDocument, second: number) {
  const { troops, spaceships, defenses } = planet.unitBuild
  for (const builds of [troops, spaceships, defenses]) {
    if (builds.activeBuild) {
      const { taskId, resourceCost } = builds.activeBuild
      const isCancelled = await taskRepository.cancelPendingTask(taskId, second)
      if (isCancelled) {
        planet.resources += resourceCost
      }
      builds.activeBuild = undefined
    }
    builds.queue = []
  }
}

// Only the owner keeps ships on the surface.
async function moveShipsToOrbit(
  planet: IPlanetDocument,
  playerId: string,
  player: FlightPlayer | null,
  second: number
) {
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
  await station(fleet, planet, player, second)
}
