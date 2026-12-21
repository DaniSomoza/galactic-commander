import MessageModel from '../models/MessageModel'

async function findMessagesByPlayerId(playerId: string) {
  return MessageModel.find({ playerId }).sort({ createdAt: -1, _id: -1 }).exec()
}

async function findMessageById(messageId: string) {
  return MessageModel.findById(messageId).exec()
}

async function findBattleReport(messageId: string, playerId: string, universeId: string) {
  return MessageModel.findOne({
    _id: messageId,
    playerId,
    universeId,
    type: 'BATTLE_REPORT_MESSAGE'
  }).exec()
}

async function countUnreadMessages(playerId: string) {
  return MessageModel.countDocuments({ playerId, isRead: false }).exec()
}

async function markMessagesAsRead(playerId: string, messageIds: string[]): Promise<number> {
  const { modifiedCount } = await MessageModel.updateMany(
    { playerId, _id: { $in: messageIds } },
    { $set: { isRead: true } }
  ).exec()

  return modifiedCount
}

async function deleteMessages(playerId: string, messageIds: string[]): Promise<number> {
  const { deletedCount } = await MessageModel.deleteMany({
    playerId,
    _id: { $in: messageIds }
  }).exec()

  return deletedCount
}

const messageRepository = {
  findMessagesByPlayerId,
  findMessageById,
  findBattleReport,
  countUnreadMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageRepository
