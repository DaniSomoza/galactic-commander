import type { PublicBattleReport } from 'game-engine/src/domain/combat/resolveBattle'
import { AxiosResponse } from 'axios'

import {
  getMessagesResponseType,
  updateMessagesResponseType
} from 'game-api-microservice/src/types/Message'
import {
  MESSAGES_DELETE_PATH,
  BATTLE_REPORTS_PATH,
  MESSAGES_PATH,
  MESSAGES_READ_PATH
} from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export async function getMessages(
  universeName: string
): Promise<AxiosResponse<getMessagesResponseType>> {
  const getMessagesEndpoint = `${gameBaseEndpoint}${MESSAGES_PATH}?universeName=${universeName}`

  return await Api.get<getMessagesResponseType>(getMessagesEndpoint)
}

export async function markMessagesAsRead(
  universeName: string,
  messageIds: string[]
): Promise<AxiosResponse<updateMessagesResponseType>> {
  const markMessagesAsReadEndpoint = `${gameBaseEndpoint}${MESSAGES_READ_PATH}`

  const payload = { universeName, messageIds }

  return await Api.post<updateMessagesResponseType, typeof payload>(
    markMessagesAsReadEndpoint,
    payload
  )
}

export async function deleteMessages(
  universeName: string,
  messageIds: string[]
): Promise<AxiosResponse<updateMessagesResponseType>> {
  const deleteMessagesEndpoint = `${gameBaseEndpoint}${MESSAGES_DELETE_PATH}`

  const payload = { universeName, messageIds }

  return await Api.post<updateMessagesResponseType, typeof payload>(deleteMessagesEndpoint, payload)
}

export async function getBattleReport(universeName: string, reportId: string, signal: AbortSignal) {
  const response = await Api.get<PublicBattleReport>(
    gameBaseEndpoint + BATTLE_REPORTS_PATH + '/' + reportId,
    {
      params: { universeName },
      signal,
      timeout: 60000,
      responseType: 'json'
    }
  )
  return response.data
}
