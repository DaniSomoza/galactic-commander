import findPlayer from './findPlayer'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import {
  GALAXIES,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/dist/domain/types/IPlanet'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'

import findConquests from './findConquests'
import cleanPlanetFields from '../utils/cleanPlanetFields'

type Coordinates = {
  galaxy: string
  sector: string
  system: string
}

async function getGalaxy(username: string, coordinates: Coordinates) {
  const galaxy = Number(coordinates.galaxy)
  const sector = Number(coordinates.sector)
  const system = Number(coordinates.system)

  const isValidGalaxy = galaxy > 0 && galaxy <= GALAXIES
  const isValidSector = sector > 0 && sector <= SECTORS_PER_GALAXIES
  const isValidSystem = system > 0 && system <= SYSTEM_PER_SECTORS

  if (!isValidGalaxy || !isValidSector || !isValidSystem) {
    throw new BadRequestError('invalid coordinates', { galaxy, sector, system })
  }

  const player = await findPlayer(username)

  const planets = await planetRepository.findPlanetsBySystem(galaxy, sector, system)

  // an unexplored planet does not reveal that it is under conquest
  const explored = planets.filter(({ exploredBy }) => exploredBy.includes(player._id.toString()))
  const conquests = await findConquests(explored)

  return {
    planets: planets.map((planet) => ({
      ...cleanPlanetFields(planet, player),
      conquests: conquests.get(planet._id.toString())
    }))
  }
}

const galaxyService = {
  getGalaxy
}

export default galaxyService
