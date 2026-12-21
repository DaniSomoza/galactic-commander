import { getFleetTestContext, processTestTasks } from './helpers/fleetTestHelpers'
import { createTask } from '../application/tasks/taskFactory'
import type { AllianceCommand } from '../domain/types/IAlliance'
import tasks from '../infrastructure/mongodb/repositories/taskRepository'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Alliance from '../infrastructure/mongodb/models/AllianceModel'
import { findAlliance } from '../infrastructure/mongodb/repositories/allianceRepository'
import Point from '../infrastructure/mongodb/models/PointModel'

test('only the creator manages members and invitations are personal, expiring and single use', async () => {
  const { player, universe } = await getFleetTestContext()
  const universeId = String(universe._id)
  const founder = String(player._id)
  const other = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'Guest', email: 'guest@example.org' }
  })
  const guest = String(other._id)
  async function run(playerId: string, command: AllianceCommand) {
    const task = await tasks.saveTask(
      createTask({ type: 'ALLIANCE_TASK', universeId, data: { playerId, command } })
    )
    await processTestTasks([task], universe)
    const result = await tasks.findTaskById(task._id)
    return result?.errorCode ?? result?.status
  }
  expect(await run(founder, { action: 'create', name: 'Orion' })).toBe('PROCESSED')
  const allianceId = String((await Alliance.findOne({ founder }).orFail())._id)
  const invite = { action: 'invite', allianceId, target: 'Guest' } as const
  expect(await run(guest, { action: 'create', name: 'orion' })).toBe('ALLIANCE_NAME')
  expect(await run(guest, { action: 'invite', allianceId, target: 'Guest' })).toBe(
    'ALLIANCE_DENIED'
  )
  expect(await run(guest, { action: 'create', name: 'Other' })).toBe('PROCESSED')
  expect(await run(founder, invite)).toBe('PROCESSED')
  expect(await run(founder, invite)).toBe('ALLIANCE_DUPLICATE')
  const message = await Message.findOne({ playerId: guest }).orFail()
  const accept = { action: 'accept', messageId: String(message._id) } as const
  expect(await run(guest, accept)).toBe('ALLIANCE_MEMBER')
  const otherAlliance = await Alliance.findOne({ founder: guest }).orFail()
  expect(await run(guest, { action: 'leave', allianceId: String(otherAlliance._id) })).toBe(
    'PROCESSED'
  )
  await message.updateOne({ $set: { 'data.expiresAt': Date.now() } })
  expect(await run(guest, accept)).toBe('ALLIANCE_INVITE')
  expect(await run(founder, invite)).toBe('PROCESSED')
  const fresh = await Message.findOne({ playerId: guest, _id: { $ne: message._id } }).orFail()
  const join = { ...accept, messageId: String(fresh._id) }
  const stranger = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'Stranger', email: 'stranger@example.org' }
  })
  expect(await run(String(stranger._id), join)).toBe('ALLIANCE_INVITE')
  expect(await run(guest, join)).toBe('PROCESSED')
  expect(await run(guest, { action: 'edit', allianceId, description: 'x', cover: '' })).toBe(
    'ALLIANCE_DENIED'
  )
  expect(await run(founder, { action: 'leave', allianceId })).toBe('ALLIANCE_FOUNDER')
  expect(
    await run(founder, { action: 'edit', allianceId, description: '**Hello**', cover: '' })
  ).toBe('PROCESSED')
  await Point.create({
    playerId: guest,
    taskId: 't',
    points: 20,
    sourceId: 'a',
    sourceName: 'x',
    type: 'Battle',
    second: 1000
  })
  expect((await findAlliance(founder, universeId))?.members[0]).toMatchObject({
    username: 'Guest',
    points: 20
  })
  expect(await run(founder, { action: 'kick', allianceId, target: 'Guest' })).toBe('PROCESSED')
  expect(await run(guest, join)).toBe('ALLIANCE_INVITE')
  expect(await run(founder, invite)).toBe('PROCESSED')
  const last = await Message.findOne({
    playerId: guest,
    'data.accepted': false,
    'data.expiresAt': { $gt: Date.now() }
  }).orFail()
  expect(await run(guest, { action: 'accept', messageId: String(last._id) })).toBe('PROCESSED')
  expect(await run(guest, { action: 'leave', allianceId })).toBe('PROCESSED')
  expect(await findAlliance(guest, universeId)).toBeNull()
  expect(await run(founder, { action: 'leave', allianceId })).toBe('PROCESSED')
  expect(await findAlliance(founder, universeId)).toBeNull()
}, 30000)
