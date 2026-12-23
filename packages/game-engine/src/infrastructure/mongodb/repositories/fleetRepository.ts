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

// Flights of other players heading to or leaving the given planets.
function findFlightsOfOthers(planetIds: string[], playerId: string) {
  return FleetModel.find({
    $or: [{ toPlanet: { $in: planetIds } }, { fromPlanet: { $in: planetIds } }],
    playerId: { $ne: playerId },
    isStationed: false,
    isFinished: false
  })
    .sort({ arriveAt: 1, _id: 1 })
    .populate(fleetPaths())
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

function findOrbit(toPlanet: string, playerId?: string) {
  return FleetModel.find({
    toPlanet,
    isStationed: true,
    isFinished: false,
    ...(playerId ? { playerId } : {})
  })
    .sort({ _id: 1 })
    .populate(fleetPaths())
}

const fleetRepository = {
  ownsFleet,
  findArrivingFleets,
  findOrbit,
  findFlightsOfOthers,
  findForeignOrbits,
  countActive,
  findFleetById,
  findFleetsByPlayerId
}

export default fleetRepository
