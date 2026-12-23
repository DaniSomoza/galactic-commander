import { PlanetCoordinatesType, PlanetType } from './Planet'
import { StartFleetTaskType, TaskType } from './Task'
import { UnitType } from './Unit'

export interface FleetUnitsType {
  unit: UnitType
  amount: number
}

export type ExploreFleetType = 'EXPLORE_FLEET_TYPE'

export type FleetTypes =
  | ExploreFleetType
  | 'DEPLOY_FLEET_TYPE'
  | 'TRANSPORT_FLEET_TYPE'
  | 'ATTACK_FLEET_TYPE'
  | 'COLONIZE_FLEET_TYPE'

export interface FleetType {
  playerId: string

  units: FleetUnitsType[]

  isStationed?: boolean
  stationedAt?: number
  deposit?: number
  isReturning: boolean
  isFinished: boolean

  fromPlanet: PlanetType
  toPlanet: PlanetType

  arriveAt: number
  startedAt: number
  duration: number
  fleetType: FleetTypes
  resources: number
  taskId?: string
}

export type ExplorePlanetData = {
  universeName: string
  fromPlanetCoordinates: PlanetCoordinatesType
  toPlanetCoordinates: PlanetCoordinatesType
  fleetUnits: {
    unitName: string
    amount: number
  }[]
  executeTaskAt?: number
}

export type DeployFleetData = ExplorePlanetData & { resources: number; deposit?: number }

export type explorePlanetFleetResponseType = { task: TaskType<StartFleetTaskType> }
