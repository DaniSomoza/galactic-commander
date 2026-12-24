import { IPlanetDocument } from 'game-engine/infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from 'game-engine/infrastructure/mongodb/models/PlayerModel'
import { PlanetType } from '../types/Planet'
import cleanUnitFields from './cleanUnitFields'

function cleanPlanetFields(planet: IPlanetDocument, player: IPlayerDocument): PlanetType {
  const {
    name,
    description,
    imgUrl,
    ownerId,
    colonizedAt,
    resources,
    resourceQuality,
    lastResourceProductionTime,
    coordinates,
    isSpecial,
    isPrincipal,
    conquests,
    specials,
    unitBuild,
    units,
    exploredBy
  } = planet

  const isExplored = exploredBy.some((playerId) => playerId === player._id.toString())

  if (!isExplored) {
    const UNEXPLORED_PLANET: PlanetType = {
      name: '',
      imgUrl: '/planets/unexplored_planet.jpeg',
      ownerId: null,
      colonizedAt: 0,
      resources: 0,
      resourceQuality: 0,
      lastResourceProductionTime: 0,
      coordinates: planet.coordinates,
      isSpecial: false,
      isPrincipal: false,
      isUnderConquer: false,
      isExplored: false,
      specials: [],
      unitBuild: EMPTY_BUILD_UNITS_QUEUE,
      units: [],
      exploredBy: []
    }

    return UNEXPLORED_PLANET
  }

  // resources and build queues are only visible for the owner of the planet
  // (other players can see the resources of the planet in the exploration reports)
  const isPlayerPlanet = player._id.toString() === ownerId

  return {
    name,
    description,
    imgUrl,
    ownerId,
    colonizedAt,
    resources: isPlayerPlanet ? resources : 0,
    resourceQuality,
    lastResourceProductionTime: isPlayerPlanet ? lastResourceProductionTime : 0,
    coordinates,
    isSpecial,
    isPrincipal,
    isUnderConquer: conquests.length > 0,
    isExplored,
    specials,
    unitBuild: isPlayerPlanet ? unitBuild : EMPTY_BUILD_UNITS_QUEUE,
    units: isPlayerPlanet && planet.populated('units') ? units.map(cleanUnitFields) : [],
    exploredBy: []
  }
}

export default cleanPlanetFields

const EMPTY_BUILD_UNITS_QUEUE = {
  troops: {
    activeBuild: undefined,
    queue: []
  },
  spaceships: {
    activeBuild: undefined,
    queue: []
  },
  defenses: {
    activeBuild: undefined,
    queue: []
  }
}
