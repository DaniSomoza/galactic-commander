import findPlayer, { findPlayerWithUniverse } from './findPlayer'
import { openBattleReport } from 'game-engine/dist/infrastructure/mongodb/repositories/battleReportRepository'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getMessagesResponseType } from '../types/Message'
import cleanMessageFields from '../utils/cleanMessageFields'

async function getPlayerMessages(
  playerId: string,
  second: number
): Promise<getMessagesResponseType> {
  const messages = await messageRepository.findMessagesByPlayerId(playerId)

  return {
    messages: messages.map((message) => cleanMessageFields(message, second)),
    unreadMessages: messages.filter(({ isRead }) => !isRead).length
  }
}

async function getMessages(
  username: string,
  universeName: string
): Promise<getMessagesResponseType> {
  const { player, universe } = await findPlayerWithUniverse(username, universeName)

  return getPlayerMessages(player._id.toString(), universe.lastProcessedTime)
}

async function markMessagesAsRead(
  username: string,
  universeName: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const { player, universe } = await findPlayerWithUniverse(username, universeName)
  const playerId = player._id.toString()

  // only the messages of the player are updated
  await messageRepository.markMessagesAsRead(playerId, messageIds)

  return getPlayerMessages(playerId, universe.lastProcessedTime)
}

async function deleteMessages(
  username: string,
  universeName: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const { player, universe } = await findPlayerWithUniverse(username, universeName)
  const playerId = player._id.toString()

  // only the messages of the player are deleted
  await messageRepository.deleteMessages(playerId, messageIds)

  return getPlayerMessages(playerId, universe.lastProcessedTime)
}

async function getBattleReport(username: string, universeName: string, reportId: string) {
  const player = await findPlayer(username, universeName)
  const message = await messageRepository.findBattleReport(
    reportId,
    String(player._id),
    player.universeId
  )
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
