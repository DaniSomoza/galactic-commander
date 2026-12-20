import PlanetModel from '../models/PlanetModel'
import { IPlanet, IPlanetCoordinates } from '../../../domain/types/IPlanet'

async function findPlanetById(planetId: string) {
  return PlanetModel.findById(planetId).exec()
}

async function findAvailablePrincipalPlanets(universeId: string) {
  return PlanetModel.find({
    universeId,
    isSpecial: false,
    isPrincipal: false,
    isExplored: false,
    isUnderConquer: false,
    ownerId: null
  }).exec()
}

async function findPlanetByCoordinates(coordinates: IPlanetCoordinates, universeId?: string) {
  return PlanetModel.findOne({
    'coordinates.galaxy': coordinates.galaxy,
    'coordinates.sector': coordinates.sector,
    'coordinates.system': coordinates.system,
    'coordinates.planet': coordinates.planet,
    ...(universeId ? { universeId } : {})
  }).exec()
}

async function findPlanetsBySystem(
  galaxy: number,
  sector: number,
  system: number,
  universeId?: string
) {
  return PlanetModel.find({
    'coordinates.galaxy': galaxy,
    'coordinates.sector': sector,
    'coordinates.system': system,
    ...(universeId ? { universeId } : {})
  })
    .sort({ 'coordinates.planet': 1 })
    .exec()
}

async function insertPlanets(planets: IPlanet[]) {
  return PlanetModel.insertMany(planets)
}

const planetRepository = {
  findPlanetById,
  findPlanetByCoordinates,
  findAvailablePrincipalPlanets,
  findPlanetsBySystem,
  insertPlanets
}

export default planetRepository
