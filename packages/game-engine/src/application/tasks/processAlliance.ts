import type { TaskHandler } from './taskRegistry'
import type { Invitation } from '../../domain/types/IAlliance'
import { cancelConquestsAfterAllianceChange } from './conquest'
import GameEngineError from '../../domain/errors/GameEngineError'
import Alliance from '../../infrastructure/mongodb/models/AllianceModel'
import Player from '../../infrastructure/mongodb/models/PlayerModel'
import Message from '../../infrastructure/mongodb/models/MessageModel'

const processAlliance: TaskHandler<'ALLIANCE_TASK'> = async (
  { data: { playerId, command } },
  second
) => {
  const actor = await Player.findOne({ _id: playerId }).select('user.username')
  if (!actor) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const current = await Alliance.findOne({ members: playerId })
  if (command.action === 'create' || command.action === 'accept') {
    if (current) {
      throw new GameEngineError('ALLIANCE_MEMBER')
    }
    if (command.action === 'create') {
      const { name } = command
      if (await Alliance.exists({ name }).collation({ locale: 'en', strength: 2 })) {
        throw new GameEngineError('ALLIANCE_NAME')
      }
      await new Alliance({ name, founder: playerId, members: [playerId] }).save()
    } else {
      const message = await Message.findOne({
        _id: command.messageId,
        playerId,
        type: 'ALLIANCE_INVITATION',
        'data.accepted': false,
        'data.expiresAt': { $gt: second }
      })
      if (!message) {
        throw new GameEngineError('ALLIANCE_INVITE')
      }
      const { allianceId } = message.data as Invitation
      const alliance = await Alliance.findOne({ _id: allianceId })
      if (!alliance) {
        throw new GameEngineError('ALLIANCE_INVITE')
      }
      alliance.members.push(playerId)
      await alliance.save()
      await cancelConquestsAfterAllianceChange(alliance.members, second)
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
      // Its last member keeps the same side, so no conquest changes.
      await current.deleteOne()
      await Message.deleteMany({
        type: 'ALLIANCE_INVITATION',
        'data.allianceId': command.allianceId,
        'data.accepted': false
      })
    } else {
      await removeMember(current, playerId, second)
    }
  } else {
    const target = await Player.findOne({ 'user.username': command.target }).select('_id')
    const id = String(target?._id)
    if (
      !target ||
      id === playerId ||
      current.members.includes(id) !== (command.action === 'kick')
    ) {
      throw new GameEngineError('ALLIANCE_TARGET')
    }
    if (command.action === 'kick') {
      await removeMember(current, id, second)
    } else {
      if (
        await Message.exists({
          playerId: id,
          type: 'ALLIANCE_INVITATION',
          'data.allianceId': command.allianceId,
          'data.accepted': false,
          'data.expiresAt': { $gt: second }
        })
      ) {
        throw new GameEngineError('ALLIANCE_DUPLICATE')
      }
      const data: Invitation = {
        allianceId: command.allianceId,
        name: current.name,
        sender: actor.user.username,
        expiresAt: second + 86_400_000,
        accepted: false
      }
      await new Message({
        type: 'ALLIANCE_INVITATION',
        playerId: id,
        createdAt: second,
        data
      }).save()
    }
  }
  return []
}
export default processAlliance

async function removeMember(
  alliance: InstanceType<typeof Alliance>,
  playerId: string,
  second: number
) {
  const previousMembers = [...alliance.members]
  alliance.members = previousMembers.filter((member) => member !== playerId)
  await alliance.save()
  await cancelConquestsAfterAllianceChange(previousMembers, second)
}
