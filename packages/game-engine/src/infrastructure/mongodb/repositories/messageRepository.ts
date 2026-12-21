import runInTransaction from '../runInTransaction'
import { releaseBattleReport } from './battleReportRepository'
import MessageModel from '../models/MessageModel'

async function findMessagesByPlayerId(playerId: string) {
  return MessageModel.find({ playerId }).sort({ createdAt: -1, _id: -1 }).exec()
}

async function findMessageById(messageId: string) {
  return MessageModel.findById(messageId).exec()
}

async function findBattleReport(reportId: string, playerId: string, universeId: string) {
  return MessageModel.findOne({
    'data.reportId': reportId,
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
  return runInTransaction(async () => {
    const filter = { playerId, _id: { $in: messageIds } }
    const references = await MessageModel.distinct('data.reportId', {
      ...filter,
      type: 'BATTLE_REPORT_MESSAGE'
    })
    const { deletedCount } = await MessageModel.deleteMany(filter)
    for (const reportId of references) {
      await releaseBattleReport(String(reportId))
    }
    return deletedCount
  })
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
