import { PlanetCoordinatesType } from './Planet'
import { SpecialType } from './Special'
import { UnitType } from './Unit'

export const EXPLORATION_REPORT_MESSAGE_TYPE = 'EXPLORATION_REPORT_MESSAGE'
export type ExplorationReportMessageType = typeof EXPLORATION_REPORT_MESSAGE_TYPE

export type ExplorationReportPlayerUnitsType = {
  playerId: string
  username: string
  raceName: string
  units: {
    unit: UnitType
    amount: number
  }[]
  // invisible units detected (without name, type or amount)
  invisibleUnits: number
}

export type ExplorationReportPlanetType = {
  name: string
  imgUrl: string
  coordinates: PlanetCoordinatesType

  resources: number
  resourceQuality: number

  isSpecial: boolean
  isPrincipal: boolean
  isUnderConquer: boolean

  specials: SpecialType[]

  owner: {
    playerId: string
    username: string
    raceName: string
  } | null
}

export type ExplorationReportMessageDataType = {
  fleetId: string
  fromPlanetCoordinates: PlanetCoordinatesType
  planet: ExplorationReportPlanetType
  units: ExplorationReportPlayerUnitsType[]
  exploredAt: number
}

export type MessageTypes = ExplorationReportMessageType

export type MessageDataType<T extends MessageTypes> = T extends ExplorationReportMessageType
  ? ExplorationReportMessageDataType
  : never

export type MessageType<T extends MessageTypes = MessageTypes> = {
  messageId: string
  type: T
  data: MessageDataType<T>
  isRead: boolean
  createdAt: number
}

export type getMessagesResponseType = {
  messages: MessageType[]
  unreadMessages: number
}

export type updateMessagesData = {
  universeName: string
  messageIds: string[]
}

export type updateMessagesResponseType = getMessagesResponseType
