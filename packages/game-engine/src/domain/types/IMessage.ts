import { ConquestFailure } from '../conquest/getConquestFailure'
import { FleetTypes } from './IFleet'
import { IPlanetCoordinates } from './IPlanet'
import { ISpecial } from './ISpecial'
import { IUnit } from './IUnit'

export const EXPLORATION_REPORT_MESSAGE_TYPE = 'EXPLORATION_REPORT_MESSAGE'
export type ExplorationReportMessageType = typeof EXPLORATION_REPORT_MESSAGE_TYPE

export type ExplorationReportUnits = {
  unit: IUnit
  amount: number
}

export type ExplorationReportPlayerUnits = {
  orbit?: boolean
  playerId: string
  username: string
  raceName: string
  // visible units (all the units if the explorer can detect invisible units)
  units: ExplorationReportUnits[]
  // invisible units are detected, but the explorer does not know which units are or how many
  invisibleUnits: number
}

export type ExplorationReportPlanet = {
  name: string
  description?: string
  imgUrl: string
  coordinates: IPlanetCoordinates

  resources: number
  resourceQuality: number

  isSpecial: boolean
  isPrincipal: boolean
  isUnderConquer: boolean

  specials: ISpecial[]

  owner: {
    playerId: string
    username: string
    raceName: string
  } | null
}

export type ExplorationReportMessageData = {
  fleetId: string
  fromPlanetCoordinates: IPlanetCoordinates
  planet: ExplorationReportPlanet
  units: ExplorationReportPlayerUnits[]
  exploredAt: number
}

export const FLEET_ERROR_MESSAGE_TYPE = 'FLEET_ERROR_MESSAGE'
export type FleetErrorMessageType = typeof FLEET_ERROR_MESSAGE_TYPE

// sent to the player when a fleet could not depart (example: no units available in the planet)
export type FleetErrorMessageData = {
  taskId: string
  fleetType: FleetTypes
  fromPlanetCoordinates: IPlanetCoordinates | null
  toPlanetCoordinates: IPlanetCoordinates | null
  units: {
    unitName: string
    amount: number
  }[]
  resources: number
  errorDetails: string
  failedAt: number
  isAutomatic?: boolean
}

export type ConquestMessageType = 'CONQUEST_MESSAGE'

export type ConquestMessageData = {
  planet: string
  coordinates: IPlanetCoordinates
  conqueror: string
  endsAt: number
  status: 'STARTED' | 'SUCCEEDED' | 'FAILED'
  reason?: ConquestFailure
}

export type MessageType =
  | 'ALLIANCE_INVITATION'
  | 'BATTLE_REPORT_MESSAGE'
  | ConquestMessageType
  | ExplorationReportMessageType
  | FleetErrorMessageType

export type MessageData<T extends MessageType> = T extends 'ALLIANCE_INVITATION'
  ? import('./IAlliance').Invitation
  : T extends 'BATTLE_REPORT_MESSAGE'
    ? import('../combat/resolveBattle').BattleReference
    : T extends ExplorationReportMessageType
      ? ExplorationReportMessageData
      : T extends FleetErrorMessageType
        ? FleetErrorMessageData
        : T extends ConquestMessageType
          ? ConquestMessageData
          : never

export interface IMessage<Type extends MessageType> {
  playerId: string

  type: Type
  data: MessageData<Type>

  isRead: boolean
  createdAt: number
}
