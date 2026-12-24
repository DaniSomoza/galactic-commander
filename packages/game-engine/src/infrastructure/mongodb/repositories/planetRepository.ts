import { Types } from 'mongoose'

import PlanetModel from '../models/PlanetModel'
import { IPlanet, IPlanetCoordinates } from '../../../domain/types/IPlanet'

async function findPlanetById(planetId: string) {
  return PlanetModel.findById(planetId).exec()
}

async function findPlanetsByIds(planetIds: string[]) {
  return PlanetModel.find({ _id: { $in: planetIds } })
    .sort({ _id: 1 })
    .exec()
}

// Planets under conquest that involve a player: as a conqueror, or through a watched or owned planet.
async function findConquestsInSight(playerId: string, planetIds: string[], ownerIds: string[]) {
  return PlanetModel.find({
    'conquests.endsAt': { $gt: 0 },
    $or: [
      { _id: { $in: planetIds } },
      { ownerId: { $in: ownerIds } },
      { 'conquests.playerId': playerId }
    ]
  })
    .sort({ _id: 1 })
    .exec()
}

// The first condition uses the index of the planets under conquest.
async function findPlanetsUnderConquestBy(playerIds: string[]) {
  return PlanetModel.find({
    'conquests.endsAt': { $gt: 0 },
    'conquests.playerId': { $in: playerIds }
  })
    .sort({ _id: 1 })
    .exec()
}

async function findAvailablePrincipalPlanetIds() {
  return PlanetModel.distinct('_id', {
    isSpecial: false,
    isPrincipal: false,
    isExplored: false,
    'conquests.0': { $exists: false },
    ownerId: null
  }).exec()
}

async function findPlanetByCoordinates(coordinates: IPlanetCoordinates) {
  return PlanetModel.findOne({
    'coordinates.galaxy': coordinates.galaxy,
    'coordinates.sector': coordinates.sector,
    'coordinates.system': coordinates.system,
    'coordinates.planet': coordinates.planet
  }).exec()
}

async function findPlanetsBySystem(galaxy: number, sector: number, system: number) {
  return PlanetModel.find({
    'coordinates.galaxy': galaxy,
    'coordinates.sector': sector,
    'coordinates.system': system
  })
    .sort({ 'coordinates.planet': 1 })
    .exec()
}

type ExploredPlanetsFilter = {
  isSpecial?: boolean
  ownerId?: string | null | { $in: string[] } | { $nin: (string | null)[] }
}

// A page of the planets explored by a player, by coordinates, and how many there are.
async function findExploredPlanets(
  playerId: string,
  filter: ExploredPlanetsFilter,
  { skip, limit }: { skip: number; limit: number }
) {
  const explored = { ...filter, exploredBy: playerId }
  const planets = await PlanetModel.find(explored)
    .sort({
      'coordinates.galaxy': 1,
      'coordinates.sector': 1,
      'coordinates.system': 1,
      'coordinates.planet': 1
    })
    .skip(skip)
    .limit(limit)
    .exec()
  return { planets, total: await PlanetModel.countDocuments(explored).exec() }
}

async function findPlanetsByQuality(minResourceQuality: number) {
  return PlanetModel.find({ resourceQuality: { $gte: minResourceQuality } })
    .select('resourceQuality')
    .lean()
    .exec()
}

async function insertPlanets(planets: IPlanet[]) {
  return PlanetModel.insertMany(planets)
}

async function setSpecialPlanetUnits(name: string, unitIds: Types.ObjectId[]) {
  await PlanetModel.updateOne({ name, isSpecial: true }, { units: unitIds }).orFail()
}

const planetRepository = {
  findPlanetById,
  findPlanetsByIds,
  findConquestsInSight,
  findPlanetsUnderConquestBy,
  findPlanetByCoordinates,
  findAvailablePrincipalPlanetIds,
  findPlanetsBySystem,
  findExploredPlanets,
  findPlanetsByQuality,
  insertPlanets,
  setSpecialPlanetUnits
}

export default planetRepository
