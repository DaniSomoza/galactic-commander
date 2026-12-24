import {
  AbandonPlanetData,
  abandonPlanetResponseType,
  PlanetCoordinatesType
} from 'game-api-microservice/src/types/Planet'
import { ABANDON_PLANET_PATH } from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export function abandonPlanet(planetCoordinates: PlanetCoordinatesType) {
  return Api.post<abandonPlanetResponseType, AbandonPlanetData>(
    `${gameBaseEndpoint}${ABANDON_PLANET_PATH}`,
    { planetCoordinates }
  )
}
