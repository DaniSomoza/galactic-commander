import mongoose, { Schema, Model, Types, Document } from 'mongoose'

import { IMessage, MessageType } from '../../../domain/types/IMessage'

const MessageSchema: Schema = new Schema({
  playerId: { type: String, required: true },
  type: { type: String, required: true },
  data: { type: Schema.Types.Mixed, required: true },
  isRead: { type: Boolean, required: true, default: false },
  createdAt: { type: Number, required: true }
})

// a page of the inbox (newest first) and the total of messages
MessageSchema.index({ playerId: 1, createdAt: -1, _id: -1 })
// unread messages counter
MessageSchema.index({ playerId: 1, isRead: 1 })

export interface IMessageDocument<Type extends MessageType = MessageType>
  extends IMessage<Type>, Document {
  _id: Types.ObjectId
}

const MessageModel: Model<IMessageDocument> = mongoose.model<IMessageDocument>(
  'Message',
  MessageSchema
)

export default MessageModel
