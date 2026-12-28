import type { PublicBattleReport } from 'game-engine/src/domain/combat/resolveBattle'

import {
  DeleteMessagesData,
  getMessageResponseType,
  getMessagesResponseType,
  MarkMessagesAsReadData,
  unreadMessagesResponseType
} from 'game-api-microservice/src/types/Message'
import {
  MESSAGES_DELETE_PATH,
  BATTLE_REPORTS_PATH,
  MESSAGES_PATH,
  MESSAGES_READ_PATH,
  MESSAGES_UNREAD_PATH
} from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export function getUnreadMessages(signal: AbortSignal) {
  return Api.get<unreadMessagesResponseType>(`${gameBaseEndpoint}${MESSAGES_UNREAD_PATH}`, {
    signal
  })
}

export function getMessages(page: number, signal: AbortSignal) {
  return Api.get<getMessagesResponseType>(`${gameBaseEndpoint}${MESSAGES_PATH}?page=${page}`, {
    signal
  })
}

export function getMessage(messageId: string, signal: AbortSignal) {
  return Api.get<getMessageResponseType>(`${gameBaseEndpoint}${MESSAGES_PATH}/${messageId}`, {
    signal
  })
}

export function markMessagesAsRead(payload: MarkMessagesAsReadData) {
  return Api.post<unreadMessagesResponseType, MarkMessagesAsReadData>(
    `${gameBaseEndpoint}${MESSAGES_READ_PATH}`,
    payload
  )
}

export function deleteMessages(messageIds: string[]) {
  return Api.post<unreadMessagesResponseType, DeleteMessagesData>(
    `${gameBaseEndpoint}${MESSAGES_DELETE_PATH}`,
    { messageIds }
  )
}

export async function getBattleReport(reportId: string, signal: AbortSignal) {
  const response = await Api.get<PublicBattleReport>(
    gameBaseEndpoint + BATTLE_REPORTS_PATH + '/' + reportId,
    {
      signal,
      timeout: 60000,
      responseType: 'json'
    }
  )
  return response.data
}
