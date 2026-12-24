import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import { landOrbit, station } from './fleetStation'

type Transfer = {
  planet: IPlanetDocument
  previousOwner: FlightPlayer | null
  newOwner: FlightPlayer
  second: number
}

// The stock stays on the planet, with the cost of the active builds. The caller has already
// produced for the previous owner.
export default async function transferPlanet(transfer: Transfer) {
  const { planet, newOwner, second } = transfer
  const previousOwnerId = planet.ownerId
  const newOwnerId = String(newOwner._id)
  planet.ownerId = newOwnerId
  planet.colonizedAt = second
  planet.lastResourceProductionTime = second
  await cancelBuilds(planet, second)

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

// The owner cannot empty the planet by ordering builds before losing it. Queued units are not
// paid yet, so only the active builds return their cost.
async function cancelBuilds(planet: IPlanetDocument, second: number) {
  const { troops, spaceships, defenses } = planet.unitBuild
  for (const builds of [troops, spaceships, defenses]) {
    if (builds.activeBuild) {
      const { taskId, resourceCost } = builds.activeBuild
      await taskRepository.cancelPendingTask(taskId, second)
      planet.resources += resourceCost
      builds.activeBuild = undefined
    }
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
