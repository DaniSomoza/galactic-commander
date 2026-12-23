import fitSurvivors from '../../domain/fleets/fitSurvivors'
import mergeUnits from '../../domain/fleets/mergeUnits'
import { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'

type Fleet = IFleetDocument
type Planet = IPlanetDocument

async function addSurface(planet: Planet, playerId: string, units: Fleet['units'], since: number) {
  if (!units.length) {
    return
  }
  const surface =
    (await playerUnitsRepository.findPlayerUnitsInThePlanet(playerId, String(planet._id))) ??
    new PlayerUnitsModel({ player: playerId, planet })
  surface.stationedAt = surface.units.length ? Math.min(surface.stationedAt ?? since, since) : since
  surface.units = mergeUnits(surface.units, units)
  await surface.save()
}

// The caller commits stock after all adjustments on this planet.
export async function adjustFleet(
  fleet: Fleet,
  planet: Planet,
  player: FlightPlayer | undefined,
  second: number,
  mode: 'flight' | 'orbit' | 'land',
  original = fleet.units
) {
  const fit = fitSurvivors(
    { units: original, resources: fleet.resources },
    fleet.units,
    fleet.resources,
    player?.perks ?? [],
    mode
  )
  await addSurface(planet, fleet.playerId, fit.excess, fleet.stationedAt ?? second)
  planet.resources += fit.dropped
  fleet.units = fit.units
  fleet.resources = fit.resources
  if (!fleet.units.length) {
    fleet.isFinished = true
    fleet.isStationed = false
  }
}

export async function station(fleet: Fleet, planet: Planet, player: FlightPlayer, second: number) {
  const [orbit] = await fleetRepository.findOrbit(String(planet._id), fleet.playerId)
  const home = planet.ownerId === fleet.playerId
  if (orbit) {
    orbit.units = mergeUnits(orbit.units, fleet.units)
    orbit.resources += fleet.resources
    orbit.stationedAt = Math.min(orbit.stationedAt ?? second, fleet.stationedAt ?? second)
    fleet.isFinished = true
    await fleet.save()
  }
  const target = orbit ?? fleet
  target.stationedAt ??= second
  target.isReturning = false
  target.isStationed = !home
  target.taskId = undefined
  target.deposit = undefined
  await adjustFleet(target, planet, player, second, home ? 'land' : 'orbit')
  await target.save()
  await planet.save()
  return []
}
