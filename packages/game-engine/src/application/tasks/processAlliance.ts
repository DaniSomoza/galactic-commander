import type { TaskHandler } from './taskRegistry'
import type { Invitation } from '../../domain/types/IAlliance'
import GameEngineError from '../../domain/errors/GameEngineError'
import Alliance from '../../infrastructure/mongodb/models/AllianceModel'
import Player from '../../infrastructure/mongodb/models/PlayerModel'
import Message from '../../infrastructure/mongodb/models/MessageModel'

const processAlliance: TaskHandler<'ALLIANCE_TASK'> = async ({
  universeId,
  data: { playerId, command }
}) => {
  const actor = await Player.findOne({ _id: playerId, universeId }).select('user.username')
  if (!actor) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const current = await Alliance.findOne({ universeId, members: playerId })
  const now = Date.now()
  if (command.action === 'create' || command.action === 'accept') {
    if (current) {
      throw new GameEngineError('ALLIANCE_MEMBER')
    }
    if (command.action === 'create') {
      const { name } = command
      if (await Alliance.exists({ universeId, name }).collation({ locale: 'en', strength: 2 })) {
        throw new GameEngineError('ALLIANCE_NAME')
      }
      await new Alliance({ name, universeId, founder: playerId, members: [playerId] }).save()
    } else {
      const message = await Message.findOne({
        _id: command.messageId,
        universeId,
        playerId,
        type: 'ALLIANCE_INVITATION',
        'data.accepted': false,
        'data.expiresAt': { $gt: now }
      })
      if (!message) {
        throw new GameEngineError('ALLIANCE_INVITE')
      }
      const { allianceId } = message.data as Invitation
      const alliance = await Alliance.findOne({ _id: allianceId, universeId })
      if (!alliance) {
        throw new GameEngineError('ALLIANCE_INVITE')
      }
      alliance.members.push(playerId)
      await alliance.save()
      await message.updateOne({ $set: { 'data.accepted': true, isRead: true } })
    }
    return []
  }
  if (
    !current ||
    String(current._id) !== command.allianceId ||
    (command.action !== 'leave' && current.founder !== playerId)
  ) {
    throw new GameEngineError('ALLIANCE_DENIED')
  }
  if (command.action === 'edit') {
    current.cover = command.cover
    current.description = command.description
    await current.save()
  } else if (command.action === 'leave') {
    if (current.founder === playerId) {
      if (current.members.length > 1) {
        throw new GameEngineError('ALLIANCE_FOUNDER')
      }
      await current.deleteOne()
      await Message.deleteMany({
        universeId,
        type: 'ALLIANCE_INVITATION',
        'data.allianceId': command.allianceId,
        'data.accepted': false
      })
    } else {
      current.members = current.members.filter((member) => member !== playerId)
      await current.save()
    }
  } else {
    const target = await Player.findOne({ universeId, 'user.username': command.target }).select(
      '_id'
    )
    const id = String(target?._id)
    if (
      !target ||
      id === playerId ||
      current.members.includes(id) !== (command.action === 'kick')
    ) {
      throw new GameEngineError('ALLIANCE_TARGET')
    }
    if (command.action === 'kick') {
      current.members = current.members.filter((member) => member !== id)
      await current.save()
    } else {
      if (
        await Message.exists({
          universeId,
          playerId: id,
          type: 'ALLIANCE_INVITATION',
          'data.allianceId': command.allianceId,
          'data.accepted': false,
          'data.expiresAt': { $gt: now }
        })
      ) {
        throw new GameEngineError('ALLIANCE_DUPLICATE')
      }
      const data: Invitation = {
        allianceId: command.allianceId,
        name: current.name,
        sender: actor.user.username,
        expiresAt: now + 86400000,
        accepted: false
      }
      await new Message({
        type: 'ALLIANCE_INVITATION',
        universeId,
        playerId: id,
        createdAt: now,
        data
      }).save()
    }
  }
  return []
}
export default processAlliance
