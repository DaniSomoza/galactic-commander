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
  findFleetsByPlayerId
}

export default fleetRepository
