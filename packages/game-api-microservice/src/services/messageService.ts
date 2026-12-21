import {
  impactsPerPage,
  replayImpacts,
  type BattleReport
} from 'game-engine/dist/domain/combat/resolveBattle'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getMessagesResponseType } from '../types/Message'
import cleanMessageFields from '../utils/cleanMessageFields'

async function findPlayer(username: string, universeName: string) {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const player = await playerRepository.findPlayerByUsername(username, universe._id.toString())

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  return player
}

async function getPlayerMessages(playerId: string): Promise<getMessagesResponseType> {
  const messages = await messageRepository.findMessagesByPlayerId(playerId)

  return {
    messages: messages.map(cleanMessageFields),
    unreadMessages: messages.filter(({ isRead }) => !isRead).length
  }
}

async function getMessages(
  username: string,
  universeName: string
): Promise<getMessagesResponseType> {
  const player = await findPlayer(username, universeName)

  return getPlayerMessages(player._id.toString())
}

async function markMessagesAsRead(
  username: string,
  universeName: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const player = await findPlayer(username, universeName)
  const playerId = player._id.toString()

  // only the messages of the player are updated
  await messageRepository.markMessagesAsRead(playerId, messageIds)

  return getPlayerMessages(playerId)
}

async function deleteMessages(
  username: string,
  universeName: string,
  messageIds: string[]
): Promise<getMessagesResponseType> {
  const player = await findPlayer(username, universeName)
  const playerId = player._id.toString()

  // only the messages of the player are deleted
  await messageRepository.deleteMessages(playerId, messageIds)

  return getPlayerMessages(playerId)
}

async function getBattleVolleys(
  username: string,
  universeName: string,
  messageId: string,
  turn: number,
  page: number
) {
  const player = await findPlayer(username, universeName)
  const message = await messageRepository.findBattleReport(
    messageId,
    String(player._id),
    player.universeId
  )
  const result = (message?.data as BattleReport | undefined)?.result
  const round = result?.rounds.find((r) => r.turn === turn)
  if (!result || !round || page > Math.ceil(round.impacts / impactsPerPage)) {
    throw new NotFoundError('Battle page not found', {})
  }
  return replayImpacts(result, turn, page)
}

const messageService = {
  getBattleVolleys,
  getMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageService
