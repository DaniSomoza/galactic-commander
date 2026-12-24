import type { FleetTypes } from 'game-engine/dist/domain/types/IFleet'
import { ConquestType, PlanetCoordinatesType, PlanetType } from './Planet'
import { RecallFleetTaskType, StartFleetTaskType, StopExplorationTaskType, TaskType } from './Task'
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
  // an exploration that continues with the next planet when the probe returns
  isAutomatic?: boolean

  fromPlanet: PlanetType
  toPlanet: PlanetType

  arriveAt: number
  startedAt: number
  duration: number
  fleetType: FleetTypes
  resources: number
  taskId?: string
}

// Another player as seen by the viewer. Units of deleted players are independent garrisons.
export type OtherPlayerType = {
  username: string
  allianceName?: string
  isAllied: boolean
}

// A flight of another player heading to (incoming) or leaving (outgoing) a planet the viewer
// owns or has units on. Allies share everything. Others never show their cargo or the units the
// viewer cannot detect.
export interface IncomingFleetType extends OtherPlayerType {
  fleetId: string
  direction: 'incoming' | 'outgoing'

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

// Units of another player in orbit or on the surface of a planet the viewer owns or has units on.
export interface ForeignUnitsType extends OtherPlayerType {
  id: string
  isOrbit: boolean
  planet: PlanetType
  units: FleetUnitsType[]
  invisibleUnits: number
  resources?: number
}

// A conquest the player takes part in: as beneficiary, as (ally of the) owner or with units there.
export type ConquestInSightType = ConquestType & { planet: PlanetType }

export type getIncomingFleetsResponseType = {
  fleets: IncomingFleetType[]
  foreignUnits: ForeignUnitsType[]
  conquests: ConquestInSightType[]
}

export type ExplorePlanetData = {
  fromPlanetCoordinates: PlanetCoordinatesType
  toPlanetCoordinates: PlanetCoordinatesType
  fleetUnits: {
    unitName: string
    amount: number
  }[]
  executeTaskAt?: number
  isAutomatic?: boolean
}

export type DeployFleetData = Omit<ExplorePlanetData, 'isAutomatic'> & {
  resources: number
  deposit?: number
}

// the finish task of the flight
export type RecallFleetData = { taskId: string }

export type StopExplorationData = RecallFleetData

export type stopExplorationResponseType = { task: TaskType<StopExplorationTaskType> }

export type recallFleetResponseType = { task: TaskType<RecallFleetTaskType> }

export type explorePlanetFleetResponseType = { task: TaskType<StartFleetTaskType> }
