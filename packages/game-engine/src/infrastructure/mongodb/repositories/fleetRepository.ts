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

// Flights of other players heading to the given planets (incoming fleets).
function findIncoming(planetIds: string[], playerId: string) {
  return FleetModel.find({
    toPlanet: { $in: planetIds },
    playerId: { $ne: playerId },
    isStationed: false,
    isFinished: false
  })
    .sort({ arriveAt: 1, _id: 1 })
    .populate(fleetPaths())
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
  findIncoming,
  countActive,
  findFleetById,
  findFleetsByPlayerId
}

export default fleetRepository
