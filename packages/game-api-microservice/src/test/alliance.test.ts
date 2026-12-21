import Message from 'game-engine/dist/infrastructure/mongodb/models/MessageModel'
import Task from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'
import tasks from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import Alliance from 'game-engine/dist/infrastructure/mongodb/models/AllianceModel'
import mongoose from 'mongoose'

test('alliance commands are authenticated, validated and queued for the session player', async () => {
  const { player, universe } = await getTestPlayer()
  const universeName = universe.name
  const headers = { authorization: getTestAuthHeader() }
  const post = (command: object) =>
    testServer.server.inject({
      method: 'POST',
      url: '/alliance',
      headers,
      body: { universeName, command }
    })
  const read = () =>
    testServer.server.inject({ method: 'GET', url: '/alliance', headers, query: { universeName } })
  expect(
    (await testServer.server.inject({ method: 'GET', url: '/alliance', query: { universeName } }))
      .statusCode
  ).toBe(401)
  expect((await post({ action: 'create', name: 'Orion', playerId: 'spoof' })).statusCode).toBe(400)
  expect(
    (
      await post({
        action: 'edit',
        allianceId: String(player._id),
        description: '',
        cover: 'data:image/svg+xml;base64,abc'
      })
    ).statusCode
  ).toBe(400)
  expect((await post({ action: 'create', name: 'Pirаtes' })).statusCode).toBe(400)
  const missing = await post({
    action: 'invite',
    allianceId: String(player._id),
    target: 'UnknownPlayer'
  })
  expect(missing.statusCode).toBe(404)
  expect(missing.json().details.code).toBe('ALLY_NOT_FOUND')
  expect(await Task().countDocuments({ type: 'ALLIANCE_TASK' })).toBe(0)
  const response = await post({ action: 'create', name: 'Orion' })
  expect(response.statusCode).toBe(202)
  expect(
    await tasks.findTaskById(new mongoose.Types.ObjectId(response.json().taskId))
  ).toMatchObject({
    type: 'ALLIANCE_TASK',
    status: 'PENDING',
    data: { playerId: String(player._id) }
  })
  expect((await read()).json()).toEqual({ alliance: null })
  await Alliance.create({
    universeId: String(universe._id),
    name: 'Orion',
    founder: String(player._id),
    members: [String(player._id)]
  })
  const view = (await read()).json().alliance
  expect(view.members).toEqual([{ username: player.user.username, founder: true, points: 0 }])
  expect(view.isFounder).toBe(true)
})

test('inbox expiry follows the simulation checkpoint', async () => {
  const { player, universe } = await getTestPlayer()
  const expiresAt = universe.lastProcessedTime + 1000
  const invite = await Message.create({
    playerId: String(player._id),
    universeId: String(universe._id),
    type: 'ALLIANCE_INVITATION',
    createdAt: universe.lastProcessedTime,
    data: { name: 'Orion', sender: 'Guest', allianceId: 'internal', accepted: false, expiresAt }
  })
  async function read() {
    const response = await testServer.server.inject({
      method: 'GET',
      url: '/messages',
      query: { universeName: universe.name },
      headers: { authorization: getTestAuthHeader() }
    })
    return response
      .json()
      .messages.find((m: { messageId: string }) => m.messageId === String(invite._id)).data
  }
  expect(await read()).toEqual({
    name: 'Orion',
    sender: 'Guest',
    accepted: false,
    expiresAt,
    expired: false
  })
  await universe.updateOne({ lastProcessedTime: expiresAt })
  expect((await read()).expired).toBe(true)
})
