import type { Types } from 'mongoose'

import runInTransaction from '../runInTransaction'
import { releaseBattleReport } from './battleReportRepository'
import MessageModel from '../models/MessageModel'

async function findMessagesByPlayerId(
  playerId: string,
  { skip, limit }: { skip: number; limit: number }
) {
  return MessageModel.find({ playerId })
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .exec()
}

async function countMessages(playerId: string) {
  return MessageModel.countDocuments({ playerId }).exec()
}

async function findMessageById(messageId: string) {
  return MessageModel.findById(messageId).exec()
}

async function findBattleReport(reportId: string, playerId: string) {
  return MessageModel.findOne({
    'data.reportId': reportId,
    playerId,
    type: 'BATTLE_REPORT_MESSAGE'
  }).exec()
}

async function findPlayerMessage(playerId: string, messageId: string) {
  return MessageModel.findOne({ _id: messageId, playerId }).exec()
}

// Only the identifiers of the messages that the player keeps with these battle reports or with
// these message ids.
async function findReportReferences(
  playerId: string,
  { reportIds, messageIds }: { reportIds: string[]; messageIds: string[] }
) {
  return MessageModel.find({
    playerId,
    $or: [{ _id: { $in: messageIds } }, { 'data.reportId': { $in: reportIds } }]
  })
    .select('data.reportId')
    .lean<{ _id: Types.ObjectId; data?: { reportId?: string } }[]>()
    .exec()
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

async function markAllMessagesAsRead(playerId: string): Promise<number> {
  const { modifiedCount } = await MessageModel.updateMany(
    { playerId, isRead: false },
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
  countMessages,
  findMessageById,
  findPlayerMessage,
  findReportReferences,
  findBattleReport,
  countUnreadMessages,
  markMessagesAsRead,
  markAllMessagesAsRead,
  deleteMessages
}

export default messageRepository
