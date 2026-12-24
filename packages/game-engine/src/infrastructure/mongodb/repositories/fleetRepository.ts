import FleetModel from '../models/FleetModel'

function fleetPaths() {
  return [
    {
      path: 'units.unit',
      ordered: true,
      populate: { path: 'requirements.researches.research', model: 'Research' }
    },
    { path: 'fromPlanet', ordered: true },
    { path: 'toPlanet', ordered: true }
  ]
}

async function countActive(playerId: string) {
  return FleetModel.countDocuments({ playerId, isFinished: false, isStationed: false }).exec()
}

function findFleetsByPlayerId(playerId: string) {
  return FleetModel.find({ playerId, isFinished: false }).populate(fleetPaths())
}

async function findFleetById(fleetId: string) {
  return FleetModel.findById(fleetId).populate(fleetPaths())
}

// Flights of other players heading to or leaving the given planets. A recalled fleet never reached
// the planet that it comes from, so nobody there can see it.
function findFlightsOfOthers(planetIds: string[], playerId: string) {
  return FleetModel.find({
    $or: [
      { toPlanet: { $in: planetIds } },
      { fromPlanet: { $in: planetIds }, isRecalled: { $ne: true } }
    ],
    playerId: { $ne: playerId },
    isStationed: false,
    isFinished: false
  })
    .sort({ arriveAt: 1, _id: 1 })
    .populate(fleetPaths())
}

// Planets where the player has a fleet in orbit (only their ids).
function findOrbitPlanetIds(playerId: string): Promise<unknown[]> {
  return FleetModel.distinct('toPlanet', { playerId, isStationed: true, isFinished: false }).exec()
}

// Fleets of other players parked in orbit of the given planets.
function findForeignOrbits(planetIds: string[], playerId: string) {
  return FleetModel.find({
    toPlanet: { $in: planetIds },
    playerId: { $ne: playerId },
    isStationed: true,
    isFinished: false
  })
    .sort({ _id: 1 })
    .populate(fleetPaths())
}

function ownsFleet(playerId: string, fleetId: string) {
  return FleetModel.exists({ _id: fleetId, playerId })
}

async function findArrivingFleets(ids: string[]) {
  const fleets = await FleetModel.find({ _id: { $in: ids } }).populate(fleetPaths())
  return new Map(fleets.map((fleet) => [String(fleet._id), fleet]))
}

function findOrbit(toPlanet: string | string[], playerId?: string) {
  return FleetModel.find({
    toPlanet: Array.isArray(toPlanet) ? { $in: toPlanet } : toPlanet,
    isStationed: true,
    isFinished: false,
    ...(playerId ? { playerId } : {})
  })
    .sort({ _id: 1 })
    .populate(fleetPaths())
}

// Fleets that remain on the given planets: in orbit or on a local mission.
async function findPresentUnits(planetIds: string[]) {
  const fleets = await FleetModel.find({ toPlanet: { $in: planetIds }, isFinished: false })
    .select('playerId units fromPlanet toPlanet isStationed')
    .populate('units.unit', 'type')
    .lean()
  return fleets
    .filter(
      ({ isStationed, fromPlanet, toPlanet }) =>
        isStationed || String(fromPlanet) === String(toPlanet)
    )
    .map(({ playerId, toPlanet, units }) => ({ playerId, planetId: String(toPlanet), units }))
}

// Capacity and hero checks only need quantities and unit attributes.
function findBuildInventory(playerId: string) {
  return FleetModel.find({ playerId, isFinished: false })
    .select('units')
    .populate('units.unit', 'name type energyCost')
    .exec()
}

const fleetRepository = {
  findBuildInventory,
  ownsFleet,
  findArrivingFleets,
  findOrbit,
  findPresentUnits,
  findFlightsOfOthers,
  findForeignOrbits,
  findOrbitPlanetIds,
  countActive,
  findFleetById,
  findFleetsByPlayerId
}

export default fleetRepository
