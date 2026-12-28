import fitFleet from '../../domain/fleets/fitFleet'
import mergeUnits from '../../domain/fleets/mergeUnits'
import FleetModel, { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'

type Fleet = IFleetDocument
type Planet = IPlanetDocument

export async function addSurface(
  planet: Planet,
  playerId: string,
  units: Fleet['units'],
  since: number
) {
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

async function landFleet(fleet: Fleet, planet: Planet, second: number) {
  await addSurface(planet, fleet.playerId, fleet.units, fleet.stationedAt ?? second)
  planet.resources += fleet.resources
  fleet.units = []
  fleet.resources = 0
  fleet.isFinished = true
  fleet.isStationed = false
}

// A new owner keeps its units on the surface.
export async function landOrbit(planet: Planet, playerId: string, second: number) {
  const [orbit] = await fleetRepository.findOrbit(String(planet._id), playerId)
  if (orbit) {
    await landFleet(orbit, planet, second)
    await orbit.save()
  }
}

type FleetFitOptions = {
  player: FlightPlayer | null
  second: number
  mode: 'flight' | 'orbit'
  original?: Fleet['units']
}

// The caller commits stock after all adjustments on this planet. Returns the units that landed.
export async function applyFleetFit(
  fleet: Fleet,
  planet: Planet,
  { player, second, mode, original = fleet.units }: FleetFitOptions
) {
  const fit = fitFleet(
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
  return fit.excess
}

export async function station(
  fleet: Fleet,
  planet: Planet,
  player: FlightPlayer | null,
  second: number
) {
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
  target.taskId = undefined
  target.deposit = undefined
  target.isAutomatic = false
  if (home) {
    await landFleet(target, planet, second)
  } else {
    target.isStationed = true
    await applyFleetFit(target, planet, { player, second, mode: 'orbit' })
  }
  await target.save()
  await planet.save()
}

// Leaves ships that are already on the planet in orbit, without a flight.
export async function stationShips(
  planet: Planet,
  playerId: string,
  ships: Fleet['units'],
  second: number,
  player: FlightPlayer | null = null,
  stationedAt = second
) {
  const fleet = new FleetModel({
    playerId,
    units: ships,
    resources: 0,
    fromPlanet: planet,
    toPlanet: planet,
    startedAt: second,
    arriveAt: second,
    duration: 0,
    stationedAt,
    fleetType: 'DEPLOY_FLEET_TYPE'
  })
  await station(fleet, planet, player, second)
}
