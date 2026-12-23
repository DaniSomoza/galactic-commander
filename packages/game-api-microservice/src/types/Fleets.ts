import type { FleetTypes } from 'game-engine/dist/domain/types/IFleet'
import { PlanetCoordinatesType, PlanetType } from './Planet'
import { StartFleetTaskType, TaskType } from './Task'
import { UnitType } from './Unit'

export interface FleetUnitsType {
  unit: UnitType
  amount: number
}

export type { FleetTypes }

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

// A flight of another player heading to a planet the viewer owns or has units on.
// Allies share everything. Others never see the cargo or units the viewer cannot detect.
export interface IncomingFleetType {
  fleetId: string
  username: string
  allianceName?: string
  isAllied: boolean

  fleetType: FleetTypes
  isReturning: boolean

  fromPlanet: PlanetType
  toPlanet: PlanetType

  startedAt: number
  arriveAt: number

  units: FleetUnitsType[]
  invisibleUnits: number
  resources?: number
}

export type getIncomingFleetsResponseType = { fleets: IncomingFleetType[] }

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
