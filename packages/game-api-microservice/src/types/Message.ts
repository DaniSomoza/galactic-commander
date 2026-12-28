import { FleetTypes } from './Fleets'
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
  orbit?: boolean
  invisibleUnits: number
}

export type ExplorationReportPlanetType = {
  name: string
  description?: string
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

export const FLEET_ERROR_MESSAGE_TYPE = 'FLEET_ERROR_MESSAGE'
export type FleetErrorMessageType = typeof FLEET_ERROR_MESSAGE_TYPE

export type FleetErrorMessageDataType = {
  taskId: string
  fleetType: FleetTypes
  fromPlanetCoordinates: PlanetCoordinatesType | null
  toPlanetCoordinates: PlanetCoordinatesType | null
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
export type ConquestMessageDataType =
  import('game-engine/dist/domain/types/IMessage').ConquestMessageData

export type MessageTypes =
  | 'ALLIANCE_INVITATION'
  | 'BATTLE_REPORT_MESSAGE'
  | ConquestMessageType
  | ExplorationReportMessageType
  | FleetErrorMessageType

export type MessageDataType<T extends MessageTypes> = T extends 'ALLIANCE_INVITATION'
  ? Omit<import('game-engine/dist/domain/types/IAlliance').Invitation, 'allianceId'> & {
      expired: boolean
    }
  : T extends 'BATTLE_REPORT_MESSAGE'
    ? import('game-engine/dist/domain/combat/resolveBattle').BattleReference
    : T extends ExplorationReportMessageType
      ? ExplorationReportMessageDataType
      : T extends FleetErrorMessageType
        ? FleetErrorMessageDataType
        : T extends ConquestMessageType
          ? ConquestMessageDataType
          : never

type BaseMessageType<T extends MessageTypes> = {
  messageId: string
  type: T
  data: MessageDataType<T>
  isRead: boolean
  createdAt: number
}

// discriminated union: message.type narrows message.data
export type MessageType<T extends MessageTypes = MessageTypes> = T extends MessageTypes
  ? BaseMessageType<T>
  : never

export const MESSAGES_PER_PAGE = 20

export type getMessagesResponseType = {
  messages: MessageType[]
  // of the whole inbox, not only of the page
  unreadMessages: number
  total: number
  pages: number
  page: number
}

export type getMessageResponseType = {
  message: MessageType
}

export type unreadMessagesResponseType = {
  unreadMessages: number
}

export type MessagesQuery = {
  page: number
}

export type MarkMessagesAsReadData =
  { messageIds: string[]; all?: undefined } | { all: true; messageIds?: undefined }

export type DeleteMessagesData = {
  messageIds: string[]
}
