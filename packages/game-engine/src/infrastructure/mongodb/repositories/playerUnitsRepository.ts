import { Types } from 'mongoose'

import { logger } from '../../logging/engineLogger'
import PlayerUnitsModel from '../models/PlayerUnitsModel'
import { IUnitDocument } from '../models/UnitModel'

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

async function findUnitsInThePlanet(planetId: string | string[]) {
  const stationed = await PlayerUnitsModel.find({
    planet: Array.isArray(planetId) ? { $in: planetId } : planetId
  })
    .sort({ _id: 1 })
    .populate(playerUnitPaths(true))
  for (const garrison of stationed) {
    // Neutral units never had a player. Only a missing player is unusual.
    const isOrphan = !garrison.player && garrison.populated('player')
    if (isOrphan && garrison.units.some((entry) => entry.amount > 0)) {
      logger.warn({
        event: 'independent_garrison',
        planetId: String(garrison.planet._id),
        garrisonId: String(garrison._id)
      })
    }
  }
  return stationed
}

async function findPlayerUnitsInThePlanet(playerId: string, planetId: string) {
  return PlayerUnitsModel.findOne({
    player: playerId,
    planet: planetId
  }).populate('units.unit')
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

// Units on the surface of the given planets, without loading their players.
async function findPresentUnits(planetIds: string[]) {
  const garrisons = await PlayerUnitsModel.find({ planet: { $in: planetIds } })
    .select('player planet units')
    .populate('units.unit', 'type')
    .lean()
  return garrisons.map(({ player, planet, units }) => ({
    playerId: String(player),
    planetId: String(planet),
    units
  }))
}

// Capacity and hero checks only need quantities and unit attributes.
function findBuildInventory(playerId: string) {
  return PlayerUnitsModel.find({ player: playerId })
    .select('units')
    .populate('units.unit', 'name type energyCost')
    .exec()
}

// Removes the units from every surface. Returns the planets where the player had any.
async function removeUnits(playerId: string, units: IUnitDocument[]) {
  const filter = { player: playerId, 'units.unit': { $in: units } }
  const planetIds: unknown[] = await PlayerUnitsModel.distinct('planet', filter).exec()
  await PlayerUnitsModel.updateMany(filter, { $pull: { units: { unit: { $in: units } } } })
  return planetIds.map(String)
}

type IndependentUnits = {
  planet: Types.ObjectId
  stationedAt: number
  units: { unit: Types.ObjectId; amount: number }[]
}

async function insertIndependentUnits(garrisons: IndependentUnits[]) {
  await PlayerUnitsModel.insertMany(garrisons.map((garrison) => ({ ...garrison, player: null })))
}

async function deleteIndependentUnits(planetId: string) {
  await PlayerUnitsModel.deleteMany({ planet: planetId, player: null })
}

const playerUnitsRepository = {
  insertIndependentUnits,
  deleteIndependentUnits,
  removeUnits,
  findBuildInventory,
  findForeignUnits,
  findPresentUnits,
  findPlanetIdsWithUnits,
  findPlayerUnitsById,
  findPlayerUnits,
  findUnitsInThePlanet,
  findPlayerUnitsInThePlanet
}

export default playerUnitsRepository
