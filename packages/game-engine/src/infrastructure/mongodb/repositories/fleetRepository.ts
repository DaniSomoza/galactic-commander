import FleetModel from '../models/FleetModel'

async function countActive(playerId: string) {
  return FleetModel.countDocuments({ playerId, isFinished: false }).exec()
}

function activeFleets(
  filter: { playerId: string } | { fromPlanet: string } | { toPlanet: string }
) {
  return FleetModel.find({ ...filter, isFinished: false })
    .populate({
      path: 'units.unit',
      populate: {
        path: 'requirements.researches.research',
        model: 'Research'
      }
    })
    .populate('fromPlanet')
    .populate('toPlanet')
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
  return FleetModel.findById(fleetId)
    .populate({
      path: 'units.unit',
      populate: {
        path: 'requirements.researches.research',
        model: 'Research'
      }
    })
    .populate('fromPlanet')
    .populate('toPlanet')
}

const fleetRepository = {
  countActive,
  findFleetById,
  findFleetsByPlayerId,
  findFleetsByToPlanetId,
  findFleetsByFromPlanetId
}

export default fleetRepository
