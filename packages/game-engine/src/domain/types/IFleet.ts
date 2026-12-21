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

export type ExploreFleetType = 'EXPLORE_FLEET_TYPE'

export type FleetTypes = ExploreFleetType | 'DEPLOY_FLEET_TYPE' | 'COLONIZE_FLEET_TYPE'

export interface IFleet {
  playerId: string
  units: IFleetUnits[]
  isReturning: boolean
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
