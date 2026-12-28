import engineRepository from 'game-engine/dist/infrastructure/mongodb/repositories/engineRepository'
import { openBattleReport } from 'game-engine/dist/infrastructure/mongodb/repositories/battleReportRepository'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import {
  getMessageResponseType,
  getMessagesResponseType,
  MarkMessagesAsReadData,
  unreadMessagesResponseType
} from '../types/Message'
import cleanMessageFields from '../utils/cleanMessageFields'
import findPlayerId from './findPlayerId'

export const MESSAGES_PER_PAGE = 20

async function getUnreadMessages(username: string): Promise<unreadMessagesResponseType> {
  const playerId = await findPlayerId(username)

  return { unreadMessages: await messageRepository.countUnreadMessages(playerId) }
}

async function getMessages(username: string, page: number): Promise<getMessagesResponseType> {
  const playerId = await findPlayerId(username)
  const { lastProcessedTime: second } = await engineRepository.getState()
  const messages = await messageRepository.findMessagesByPlayerId(playerId, {
    skip: (page - 1) * MESSAGES_PER_PAGE,
    limit: MESSAGES_PER_PAGE
  })
  const total = await messageRepository.countMessages(playerId)

  return {
    messages: messages.map((message) => cleanMessageFields(message, second)),
    unreadMessages: await messageRepository.countUnreadMessages(playerId),
    total,
    pages: Math.ceil(total / MESSAGES_PER_PAGE),
    page
  }
}

async function getMessage(username: string, messageId: string): Promise<getMessageResponseType> {
  const playerId = await findPlayerId(username)
  const message = await messageRepository.findPlayerMessage(playerId, messageId)

  // a message of another player returns the same error as a message that does not exist
  if (!message) {
    throw new NotFoundError('Message not found', {})
  }

  const { lastProcessedTime: second } = await engineRepository.getState()

  return { message: cleanMessageFields(message, second) }
}

async function markMessagesAsRead(
  username: string,
  { messageIds }: MarkMessagesAsReadData
): Promise<unreadMessagesResponseType> {
  const playerId = await findPlayerId(username)

  // only the messages of the player are updated
  if (messageIds) {
    await messageRepository.markMessagesAsRead(playerId, messageIds)
  } else {
    await messageRepository.markAllMessagesAsRead(playerId)
  }

  return { unreadMessages: await messageRepository.countUnreadMessages(playerId) }
}

async function deleteMessages(
  username: string,
  messageIds: string[]
): Promise<unreadMessagesResponseType> {
  const playerId = await findPlayerId(username)

  // only the messages of the player are deleted
  await messageRepository.deleteMessages(playerId, messageIds)

  return { unreadMessages: await messageRepository.countUnreadMessages(playerId) }
}

async function getBattleReport(username: string, reportId: string) {
  const playerId = await findPlayerId(username)
  const message = await messageRepository.findBattleReport(reportId, playerId)
  const stream = message && (await openBattleReport(reportId))
  if (!stream) {
    throw new NotFoundError('Battle report not found', {})
  }
  return stream
}

const messageService = {
  getBattleReport,
  getMessage,
  getMessages,
  getUnreadMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageService
