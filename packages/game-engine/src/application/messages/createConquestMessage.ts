import { ConquestMessageData, ConquestMessageType, IMessage } from '../../domain/types/IMessage'
import MessageModel from '../../infrastructure/mongodb/models/MessageModel'

// creates (but not saves) a message about the progress of a conquest
export default function createConquestMessage(
  playerId: string,
  data: ConquestMessageData,
  second: number
) {
  const message: IMessage<ConquestMessageType> = {
    playerId,
    type: 'CONQUEST_MESSAGE',
    isRead: false,
    createdAt: second,
    data
  }
  return new MessageModel(message)
}
