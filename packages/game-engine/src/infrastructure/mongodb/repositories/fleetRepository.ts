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
  return FleetModel.countDocuments({ playerId, isFinished: false }).exec()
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

const fleetRepository = {
  countActive,
  findFleetById,
  findFleetsByPlayerId,
  findFleetsByToPlanetId,
  findFleetsByFromPlanetId
}

export default fleetRepository
