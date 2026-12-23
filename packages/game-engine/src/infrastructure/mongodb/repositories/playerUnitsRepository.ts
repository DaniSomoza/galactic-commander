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

// Planets where the player has at least one unit on the surface (only their ids).
function findPlanetIdsWithUnits(playerId: string): Promise<unknown[]> {
  return PlayerUnitsModel.distinct('planet', {
    player: playerId,
    units: { $elemMatch: { amount: { $gt: 0 } } }
  }).exec()
}

// Units of other players (or of deleted players) on the surface of the given planets.
async function findForeignUnits(planetIds: string[], playerId: string) {
  return PlayerUnitsModel.find({ planet: { $in: planetIds }, player: { $ne: playerId } })
    .sort({ _id: 1 })
    .populate(playerUnitPaths())
}

const playerUnitsRepository = {
  findForeignUnits,
  findPlanetIdsWithUnits,
  findPlayerUnitsById,
  findPlayerUnits,
  findUnitsInThePlanet,
  findPlayerUnitsInThePlanet
}

export default playerUnitsRepository
