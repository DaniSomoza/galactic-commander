import { getFleetTestContext, processTestTasks } from './helpers/fleetTestHelpers'
import { createTask } from '../application/tasks/taskFactory'
import type { AllianceCommand } from '../domain/types/IAlliance'
import tasks from '../infrastructure/mongodb/repositories/taskRepository'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Alliance from '../infrastructure/mongodb/models/AllianceModel'
import { findAlliance } from '../infrastructure/mongodb/repositories/allianceRepository'
import Point from '../infrastructure/mongodb/models/PointModel'

async function setupAlliance() {
  const { player, universe } = await getFleetTestContext()
  const universeId = String(universe._id)
  const founder = String(player._id)
  const other = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'Guest', email: 'guest@example.org' }
  })
  const guest = String(other._id)
  universe.lastProcessedTime = 1700000000000
  function enqueue(playerId: string, command: AllianceCommand) {
    return tasks.saveTask(
      createTask({ type: 'ALLIANCE_TASK', universeId, data: { playerId, command } })
    )
  }
  async function run(playerId: string, command: AllianceCommand) {
    const task = await enqueue(playerId, command)
    await processTestTasks([task], universe)
    const result = await tasks.findTaskById(task._id)
    return result?.errorCode ?? result?.status
  }
  expect(await run(founder, { action: 'create', name: 'Orion' })).toBe('PROCESSED')
  const allianceId = String((await Alliance.findOne({ founder }).orFail())._id)
  const invite = { action: 'invite', allianceId, target: 'Guest' } as const
  return { player, universe, founder, guest, run, enqueue, allianceId, invite }
}

test('only the creator manages members and invitations are personal, expiring and single use', async () => {
  const { player, universe, founder, guest, run, allianceId, invite } = await setupAlliance()
  const universeId = String(universe._id)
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
  await message.updateOne({ $set: { 'data.expiresAt': 0 } })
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
    'data.expiresAt': { $gt: 0 }
  }).orFail()
  expect(await run(guest, { action: 'accept', messageId: String(last._id) })).toBe('PROCESSED')
  expect(await run(guest, { action: 'leave', allianceId })).toBe('PROCESSED')
  expect(await findAlliance(guest, universeId)).toBeNull()
  expect(await run(founder, { action: 'leave', allianceId })).toBe('PROCESSED')
  expect(await findAlliance(founder, universeId)).toBeNull()
}, 30000)

test('founder cannot abandon members', async () => {
  const { founder, guest, allianceId, run } = await setupAlliance()
  await Alliance.updateOne({ _id: allianceId }, { $push: { members: guest } })
  expect(await run(founder, { action: 'leave', allianceId })).toBe('ALLIANCE_FOUNDER')
  expect((await Alliance.findById(allianceId).orFail()).members).toEqual([founder, guest])
})

test('disband removes outstanding invitations', async () => {
  const { founder, guest, allianceId, run, invite } = await setupAlliance()
  expect(await run(founder, invite)).toBe('PROCESSED')
  const message = await Message.findOne({ playerId: guest }).orFail()
  expect(await run(founder, { action: 'leave', allianceId })).toBe('PROCESSED')
  expect(await Message.findById(message._id)).toBeNull()
})

test.each([
  [86399000, 'PROCESSED'],
  [86400000, 'ALLIANCE_INVITE']
] as const)('accept after %i simulated milliseconds', async (offset, status) => {
  const { universe, founder, guest, run, invite } = await setupAlliance()
  const start = universe.lastProcessedTime
  expect(await run(founder, invite)).toBe('PROCESSED')
  const message = await Message.findOne({ playerId: guest }).orFail()
  expect(message).toMatchObject({ createdAt: start, data: { expiresAt: start + 86400000 } })
  universe.lastProcessedTime = start + offset
  expect(await run(guest, { action: 'accept', messageId: String(message._id) })).toBe(status)
})

test('only one of two same-second acceptances succeeds', async () => {
  const { player, universe, founder, guest, run, invite, enqueue } = await setupAlliance()
  const rival = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'Rival', email: 'rival@example.org' }
  })
  const id = String(rival._id)
  expect(await run(id, { action: 'create', name: 'Rivals' })).toBe('PROCESSED')
  const second = await Alliance.findOne({ founder: id }).orFail()
  expect(await run(founder, invite)).toBe('PROCESSED')
  expect(await run(id, { ...invite, allianceId: String(second._id) })).toBe('PROCESSED')
  const messages = await Message.find({ playerId: guest }).sort({ _id: 1 })
  const first = await enqueue(guest, { action: 'accept', messageId: String(messages[0]._id) })
  const last = await enqueue(guest, { action: 'accept', messageId: String(messages[1]._id) })
  await processTestTasks([last, first], universe)
  expect((await tasks.findTaskById(last._id))?.errorCode).toBe('ALLIANCE_MEMBER')
  expect(await Alliance.countDocuments({ members: guest })).toBe(1)
  expect(await Message.countDocuments({ playerId: guest, 'data.accepted': true })).toBe(1)
})
