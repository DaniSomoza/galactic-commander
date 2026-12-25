import { AxiosResponse } from 'axios'

import {
  DeployFleetData,
  explorePlanetFleetResponseType,
  getIncomingFleetsResponseType,
  RecallFleetData,
  recallFleetResponseType,
  StopExplorationData,
  stopExplorationResponseType
} from 'game-api-microservice/src/types/Fleets'
import {
  TRANSPORT_FLEET_PATH,
  ATTACK_FLEET_PATH,
  COLONIZE_FLEET_PATH,
  CONQUEST_FLEET_PATH,
  DEPLOY_FLEET_PATH,
  EXPLORE_PLANET_FLEET_PATH,
  INCOMING_FLEETS_PATH,
  RECALL_FLEET_PATH,
  STOP_EXPLORATION_PATH
} from 'game-api-microservice/src/routes/constants'
import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export async function explorePlanetFleet(
  fleetUnits: { unitName: string; amount: number }[],
  fromPlanetCoordinates: PlanetCoordinatesType,
  toPlanetCoordinates: PlanetCoordinatesType,
  executeTaskAt?: number,
  isAutomatic?: boolean
): Promise<AxiosResponse<explorePlanetFleetResponseType>> {
  const explorePlanetFleetEndpoint = `${gameBaseEndpoint}${EXPLORE_PLANET_FLEET_PATH}`

  const payload = {
    fromPlanetCoordinates,
    toPlanetCoordinates,
    fleetUnits,
    executeTaskAt,
    isAutomatic
  }

  return await Api.post<explorePlanetFleetResponseType, typeof payload>(
    explorePlanetFleetEndpoint,
    payload
  )
}

export function deployFleet(data: DeployFleetData) {
  return Api.post<explorePlanetFleetResponseType, DeployFleetData>(
    `${gameBaseEndpoint}${DEPLOY_FLEET_PATH}`,
    data
  )
}
export function transportFleet(data: DeployFleetData) {
  return Api.post<explorePlanetFleetResponseType, DeployFleetData>(
    `${gameBaseEndpoint}${TRANSPORT_FLEET_PATH}`,
    data
  )
}
export function attackFleet(data: DeployFleetData) {
  return Api.post<explorePlanetFleetResponseType, DeployFleetData>(
    `${gameBaseEndpoint}${ATTACK_FLEET_PATH}`,
    data
  )
}
export function colonizeFleet(data: DeployFleetData) {
  return Api.post<explorePlanetFleetResponseType, DeployFleetData>(
    `${gameBaseEndpoint}${COLONIZE_FLEET_PATH}`,
    data
  )
}
export function conquestFleet(data: DeployFleetData) {
  return Api.post<explorePlanetFleetResponseType, DeployFleetData>(
    `${gameBaseEndpoint}${CONQUEST_FLEET_PATH}`,
    data
  )
}

export function recallFleet(taskId: string) {
  return Api.post<recallFleetResponseType, RecallFleetData>(
    `${gameBaseEndpoint}${RECALL_FLEET_PATH}`,
    { taskId }
  )
}

export function stopExploration(taskId: string) {
  return Api.post<stopExplorationResponseType, StopExplorationData>(
    `${gameBaseEndpoint}${STOP_EXPLORATION_PATH}`,
    { taskId }
  )
}

export function getIncomingFleets() {
  return Api.get<getIncomingFleetsResponseType>(`${gameBaseEndpoint}${INCOMING_FLEETS_PATH}`)
}
