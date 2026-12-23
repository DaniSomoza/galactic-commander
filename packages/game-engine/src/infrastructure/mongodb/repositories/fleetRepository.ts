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

function activeFleets(
  filter: { playerId: string } | { fromPlanet: string } | { toPlanet: string }
) {
  return FleetModel.find({ ...filter, isFinished: false }).populate(fleetPaths())
}

function findFleetsByPlayerId(playerId: string) {
  return activeFleets({ playerId })
}
function findFleetsByFromPlanetId(fromPlanet: string) {
  return activeFleets({ fromPlanet })
}
function findFleetsByToPlanetId(toPlanet: string) {
  return activeFleets({ toPlanet })
}

async function findFleetById(fleetId: string) {
  return FleetModel.findById(fleetId).populate(fleetPaths())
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
  findOrbit,
  countActive,
  findFleetById,
  findFleetsByPlayerId,
  findFleetsByToPlanetId,
  findFleetsByFromPlanetId
}

export default fleetRepository
