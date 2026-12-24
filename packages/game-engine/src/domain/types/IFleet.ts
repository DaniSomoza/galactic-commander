import { IPlanet } from './IPlanet'
import { IUnit } from './IUnit'

export interface IFleetUnits {
  unit: IUnit
  amount: number
}

// minimum unit data required to compute the fleet speed and duration
export interface IFleetUnitsStats {
  unit: Pick<IUnit, 'type' | 'subtype' | 'stats'>
  amount: number
}

export const fleetTypes = [
  'EXPLORE_FLEET_TYPE',
  'DEPLOY_FLEET_TYPE',
  'TRANSPORT_FLEET_TYPE',
  'ATTACK_FLEET_TYPE',
  'COLONIZE_FLEET_TYPE',
  'CONQUEST_FLEET_TYPE'
] as const
export type FleetTypes = (typeof fleetTypes)[number]

export interface IFleet {
  playerId: string
  units: IFleetUnits[]
  isStationed?: boolean
  stationedAt?: number
  deposit?: number
  isReturning: boolean
  // a return from a planet that the fleet never reached
  isRecalled?: boolean
  // the probe leaves for the next unexplored planet when it returns
  isAutomatic?: boolean
  isFinished: boolean
  fromPlanet: IPlanet
  toPlanet: IPlanet
  arriveAt: number
  startedAt: number
  duration: number
  fleetType: FleetTypes
  resources: number
  taskId?: string
}
