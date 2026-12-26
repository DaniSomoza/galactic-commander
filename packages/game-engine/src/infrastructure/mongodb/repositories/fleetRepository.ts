import FleetModel from '../models/FleetModel'
import { IUnitDocument } from '../models/UnitModel'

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

// Planets that a probe of the player is on its way to explore (only their ids).
async function findExplorationTargetIds(playerId: string) {
  const planetIds: unknown[] = await FleetModel.distinct('toPlanet', {
    playerId,
    fleetType: 'EXPLORE_FLEET_TYPE',
    isReturning: false,
    isStationed: false,
    isFinished: false
  }).exec()
  return planetIds.map(String)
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
    .filter(isPresent)
    .map(({ playerId, toPlanet, units }) => ({ playerId, planetId: String(toPlanet), units }))
}

// Capacity and hero checks only need quantities and unit attributes.
function findBuildInventory(playerId: string) {
  return FleetModel.find({ playerId, isFinished: false })
    .select('units')
    .populate('units.unit', 'name type energyCost')
    .exec()
}

// Removes the units from every orbit and flight. Returns the fleets that had any.
async function removeUnits(playerId: string, units: IUnitDocument[]) {
  const filter = { playerId, isFinished: false, 'units.unit': { $in: units } }
  const shipIds = new Set(
    units.filter(({ type }) => type === 'SPACESHIP').map(({ _id }) => String(_id))
  )
  const fleets = await FleetModel.find(filter)
    .select('fromPlanet toPlanet isStationed units')
    .lean()
  await FleetModel.updateMany(filter, { $pull: { units: { unit: { $in: units } } } })
  return fleets.map((fleet) => ({
    fleetId: String(fleet._id),
    planetId: String(fleet.toPlanet),
    isStationed: !!fleet.isStationed,
    isPresent: isPresent(fleet),
    hasLostShip: fleet.units.some(({ unit }) => shipIds.has(String(unit)))
  }))
}

type Location = { isStationed?: boolean; fromPlanet: unknown; toPlanet: unknown }

// An orbit or a local mission never leaves the planet.
function isPresent({ isStationed, fromPlanet, toPlanet }: Location) {
  return isStationed || String(fromPlanet) === String(toPlanet)
}

const fleetRepository = {
  removeUnits,
  findBuildInventory,
  ownsFleet,
  findArrivingFleets,
  findOrbit,
  findPresentUnits,
  findFlightsOfOthers,
  findForeignOrbits,
  findOrbitPlanetIds,
  findExplorationTargetIds,
  countActive,
  findFleetById,
  findFleetsByPlayerId
}

export default fleetRepository
