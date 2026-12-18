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

export type MessageType = ExplorationReportMessageType

export type MessageData<T extends MessageType> = T extends ExplorationReportMessageType
  ? ExplorationReportMessageData
  : never

export interface IMessage<Type extends MessageType> {
  playerId: string
  universeId: string

  type: Type
  data: MessageData<Type>

  isRead: boolean
  createdAt: number
}
