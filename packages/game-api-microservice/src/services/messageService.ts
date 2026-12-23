import engineRepository from 'game-engine/dist/infrastructure/mongodb/repositories/engineRepository'
import findPlayer from './findPlayer'
import { openBattleReport } from 'game-engine/dist/infrastructure/mongodb/repositories/battleReportRepository'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getMessagesResponseType } from '../types/Message'
import cleanMessageFields from '../utils/cleanMessageFields'

async function getPlayerMessages(playerId: string): Promise<getMessagesResponseType> {
  const { lastProcessedTime: second } = await engineRepository.getState()
  const messages = await messageRepository.findMessagesByPlayerId(playerId)

  return {
    messages: messages.map((message) => cleanMessageFields(message, second)),
    unreadMessages: messages.filter(({ isRead }) => !isRead).length
  }
}

async function getMessages(username: string): Promise<getMessagesResponseType> {
  const player = await findPlayer(username)

  return getPlayerMessages(player._id.toString())
}

async function markMessagesAsRead(
  username: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()

  // only the messages of the player are updated
  await messageRepository.markMessagesAsRead(playerId, messageIds)

  return getPlayerMessages(playerId)
}

async function deleteMessages(
  username: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()

  // only the messages of the player are deleted
  await messageRepository.deleteMessages(playerId, messageIds)

  return getPlayerMessages(playerId)
}

async function getBattleReport(username: string, reportId: string) {
  const player = await findPlayer(username)
  const message = await messageRepository.findBattleReport(reportId, String(player._id))
  const stream = message && (await openBattleReport(reportId))
  if (!stream) {
    throw new NotFoundError('Battle report not found', {})
  }
  return stream
}

const messageService = {
  getBattleReport,
  getMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageService
