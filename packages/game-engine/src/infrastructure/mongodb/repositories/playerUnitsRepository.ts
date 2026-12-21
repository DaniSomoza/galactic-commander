import { logger } from '../../logging/engineLogger'
import PlayerUnitsModel from '../models/PlayerUnitsModel'

function playerUnitPaths(includeRace = false) {
  return [
    {
      path: 'player',
      ordered: true,
      ...(includeRace ? { populate: { path: 'race', model: 'Race' } } : {})
    },
    {
      path: 'units.unit',
      ordered: true,
      populate: { path: 'requirements.researches.research', model: 'Research' }
    },
    { path: 'planet', ordered: true }
  ]
}

async function findPlayerUnitsById(unitsInThePlanetId: string) {
  return PlayerUnitsModel.findById(unitsInThePlanetId).populate(playerUnitPaths())
}

async function findPlayerUnits(playerId: string) {
  return PlayerUnitsModel.find({
    player: playerId
  }).populate(playerUnitPaths())
}

async function findUnitsInThePlanet(planetId: string) {
  const stationed = await PlayerUnitsModel.find({ planet: planetId })
    .sort({ _id: 1 })
    .populate(playerUnitPaths(true))
  for (const garrison of stationed) {
    if (!garrison.player && garrison.units.some((entry) => entry.amount > 0)) {
      logger.warn({ event: 'independent_garrison', planetId, garrisonId: String(garrison._id) })
    }
  }
  return stationed
}

async function findPlayerUnitsInThePlanet(playerId: string, planetId: string) {
  return PlayerUnitsModel.findOne({
    player: playerId,
    planet: planetId
  }).populate(playerUnitPaths())
}

const playerUnitsRepository = {
  findPlayerUnitsById,
  findPlayerUnits,
  findUnitsInThePlanet,
  findPlayerUnitsInThePlanet
}

export default playerUnitsRepository
