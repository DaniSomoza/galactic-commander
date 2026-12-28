import {
  battleArchive,
  openBattleReport
} from 'game-engine/dist/infrastructure/mongodb/repositories/battleReportRepository'
import { gunzipSync } from 'node:zlib'
import resolveBattle from 'game-engine/dist/domain/combat/resolveBattle'
import { combatUnit } from 'game-engine/dist/domain/combat/combat'
import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceSpaceshipUnit } from 'game-engine/dist/test/mocks/unitMocks'
import MessageModel from 'game-engine/dist/infrastructure/mongodb/models/MessageModel'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import {
  EXPLORATION_REPORT_MESSAGE_TYPE,
  FLEET_ERROR_MESSAGE_TYPE
} from 'game-engine/dist/domain/types/IMessage'

import { MessageType } from '../types/Message'
import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

async function createTestExplorationReport(playerId: string, createdAt: number, isRead = false) {
  return MessageModel.create({
    playerId,
    type: EXPLORATION_REPORT_MESSAGE_TYPE,
    isRead,
    createdAt,
    data: {
      fleetId: new mongoose.Types.ObjectId().toString(),
      fromPlanetCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates,
      exploredAt: createdAt,
      planet: {
        name: AVAILABLE_PLANET_TEST_1.name,
        imgUrl: AVAILABLE_PLANET_TEST_1.imgUrl,
        coordinates: AVAILABLE_PLANET_TEST_1.coordinates,
        resources: 1_234,
        resourceQuality: 80,
        isSpecial: false,
        isPrincipal: false,
        isUnderConquer: false,
        specials: [],
        owner: null
      },
      units: [
        {
          playerId: 'other_player_id',
          username: 'other_player',
          raceName: 'PIRATES_RACE_NAME',
          units: [{ unit: testRaceSpaceshipUnit, amount: 3 }],
          invisibleUnits: 2
        }
      ]
    }
  })
}

describe('messages', () => {
  it('returns the player messages (newest first)', async () => {
    const { player } = await getTestPlayer()
    const playerId = player._id.toString()

    const oldMessage = await createTestExplorationReport(playerId, 1_000, true)
    const newMessage = await createTestExplorationReport(playerId, 2_000)

    // other player message
    await createTestExplorationReport(new mongoose.Types.ObjectId().toString(), 3_000)

    const response = await testServer.server.inject({
      method: 'GET',
      url: `/messages`,
      headers: { authorization: getTestAuthHeader() }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    const { messages, unreadMessages } = JSON.parse(response.body)

    expect(unreadMessages).toEqual(1)
    expect(messages).toHaveLength(2)
    expect(messages[0].messageId).toEqual(newMessage._id.toString())
    expect(messages[0].isRead).toEqual(false)
    expect(messages[0].type).toEqual(EXPLORATION_REPORT_MESSAGE_TYPE)
    expect(messages[0].createdAt).toEqual(2_000)
    expect(messages[0].data.planet.name).toEqual(AVAILABLE_PLANET_TEST_1.name)
    expect(messages[0].data.planet.resources).toEqual(1_234)
    expect(messages[0].data.units[0].username).toEqual('other_player')
    expect(messages[0].data.units[0].units[0].unit.name).toEqual(testRaceSpaceshipUnit.name)
    expect(messages[0].data.units[0].units[0].amount).toEqual(3)
    expect(messages[0].data.units[0].invisibleUnits).toEqual(2)
    expect(messages[1].messageId).toEqual(oldMessage._id.toString())
    expect(messages[1].isRead).toEqual(true)
  })

  it('returns the conquest messages without internal fields', async () => {
    const { player } = await getTestPlayer()
    const data = {
      planet: AVAILABLE_PLANET_TEST_1.name,
      coordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      conqueror: 'conqueror',
      endsAt: 9_000,
      status: 'FAILED',
      reason: 'NO_TROOPS'
    }
    await MessageModel.create({
      playerId: String(player._id),
      type: 'CONQUEST_MESSAGE',
      isRead: false,
      createdAt: 5_000,
      data: { ...data, taskId: 'internal' }
    })
    const response = await testServer.server.inject({
      method: 'GET',
      url: `/messages`,
      headers: { authorization: getTestAuthHeader() }
    })
    expect(response.json().messages).toMatchObject([{ type: 'CONQUEST_MESSAGE' }])
    expect(response.json().messages[0].data).toEqual(data)
  })

  it('returns the fleet error messages', async () => {
    const { player } = await getTestPlayer()

    const taskId = new mongoose.Types.ObjectId().toString()

    await MessageModel.create({
      playerId: player._id.toString(),
      type: FLEET_ERROR_MESSAGE_TYPE,
      isRead: false,
      createdAt: 5_000,
      data: {
        taskId,
        fleetType: 'EXPLORE_FLEET_TYPE',
        fromPlanetCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates,
        toPlanetCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
        units: [{ unitName: 'SPACESHIP_PIRATE_RECON_DRONE_NAME', amount: 1 }],
        resources: 0,
        errorDetails: 'invalid units in the planet',
        failedAt: 5_000
      }
    })

    const response = await testServer.server.inject({
      method: 'GET',
      url: `/messages`,
      headers: { authorization: getTestAuthHeader() }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    const { messages, unreadMessages } = JSON.parse(response.body)

    expect(unreadMessages).toEqual(1)
    expect(messages[0].type).toEqual(FLEET_ERROR_MESSAGE_TYPE)
    expect(messages[0].data).toEqual({
      taskId,
      fleetType: 'EXPLORE_FLEET_TYPE',
      fromPlanetCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates,
      toPlanetCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      units: [{ unitName: 'SPACESHIP_PIRATE_RECON_DRONE_NAME', amount: 1 }],
      resources: 0,
      errorDetails: 'invalid units in the planet',
      failedAt: 5_000
    })
  })

  it('marks the player messages as read', async () => {
    const { player } = await getTestPlayer()
    const playerId = player._id.toString()
    const otherPlayerId = new mongoose.Types.ObjectId().toString()

    const message = await createTestExplorationReport(playerId, 1_000)
    const otherPlayerMessage = await createTestExplorationReport(otherPlayerId, 1_000)

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/messages/read',
      headers: { authorization: getTestAuthHeader() },
      body: {
        messageIds: [message._id.toString(), otherPlayerMessage._id.toString()]
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    expect(response.json()).toEqual({ unreadMessages: 0 })
    expect((await messageRepository.findMessageById(message._id.toString()))!.isRead).toEqual(true)

    // other player messages are not updated
    const notUpdatedMessage = await messageRepository.findMessageById(
      otherPlayerMessage._id.toString()
    )
    expect(notUpdatedMessage!.isRead).toEqual(false)
  })

  it('deletes the player messages', async () => {
    const { player } = await getTestPlayer()
    const playerId = player._id.toString()
    const otherPlayerId = new mongoose.Types.ObjectId().toString()

    const message = await createTestExplorationReport(playerId, 1_000)
    const otherPlayerMessage = await createTestExplorationReport(otherPlayerId, 1_000)

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/messages/delete',
      headers: { authorization: getTestAuthHeader() },
      body: {
        messageIds: [message._id.toString(), otherPlayerMessage._id.toString()]
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    expect(response.json()).toEqual({ unreadMessages: 0 })
    expect(await messageRepository.findMessageById(message._id.toString())).toBe(null)

    // other player messages are not deleted
    expect(await messageRepository.findMessageById(otherPlayerMessage._id.toString())).not.toBe(
      null
    )
  })

  it('returns a validation error for invalid message ids', async () => {
    const response = await testServer.server.inject({
      method: 'POST',
      url: '/messages/read',
      headers: { authorization: getTestAuthHeader() },
      body: {
        messageIds: ['invalid_id']
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })
})

it('shares one immutable battle only with recipients and cleans up after the last deletion', async () => {
  const { player } = await getTestPlayer()
  const result = resolveBattle(
    ['Ana', 'Leo'].map((name) => ({
      player: name,
      side: name,
      source: 'private-source',
      landing: false,
      bonuses: [{ FLEET_ATTACK_BONUS: 10, sourceId: 'private-bonus' }],
      units: [
        {
          unit: {
            ...combatUnit(testRaceSpaceshipUnit),
            invisible: true,
            attack: 100,
            health: 250,
            shield: 0,
            _id: 'private-unit'
          },
          amount: 1
        }
      ]
    })),
    42
  )
  // Cross two block boundaries and leave subsequent rounds untouched.
  const first = result.rounds[0]
  first.volleys = Array.from({ length: 1001 }, (_, i) => ({ ...first.volleys[i % 2], shot: i + 1 }))
  first.impacts = first.volleys.length
  const archive = battleArchive()
  for (const round of result.rounds) {
    archive.record(round.turn, round.volleys)
  }
  const observer = { player: 'Observer', probe: 'Probe', playerId: 'private-id' }
  const data = await archive.save({ planet: 'Base', claims: [], observers: [observer], result }, 2)
  const otherId = String(new mongoose.Types.ObjectId())
  async function deliver(playerId: string) {
    return MessageModel.create({
      type: 'BATTLE_REPORT_MESSAGE',
      playerId,
      createdAt: 1000,
      data: playerId === otherId ? data : { ...data, resourcesLost: 42 }
    })
  }
  const headers = { authorization: getTestAuthHeader() }
  const get = (id: string, encoding = 'identity') =>
    testServer.server.inject({
      method: 'GET',
      url: '/battle-reports/' + id,
      headers: { ...headers, 'accept-encoding': encoding }
    })
  const other = await deliver(otherId)
  expect((await get(data.reportId)).statusCode).toBe(StatusCodes.NOT_FOUND)
  expect((await get('bad')).statusCode).toBe(StatusCodes.BAD_REQUEST)
  const mine = await deliver(String(player._id))
  const inbox = await testServer.server.inject({
    method: 'GET',
    url: '/messages',
    headers
  })
  expect(inbox.json().messages.map((m: { data: unknown }) => m.data)).toEqual([
    { ...data, resourcesLost: 42 }
  ])
  const response = await get(data.reportId)
  expect(response.statusCode).toBe(StatusCodes.OK)
  expect(response.json().result.rounds).toEqual(result.rounds)
  expect(response.json()).toMatchObject({
    planet: 'Base',
    observers: [{ player: 'Observer', probe: 'Probe' }],
    result: {
      reason: 'mutual',
      players: result.players.map(({ player, side }) => ({
        player,
        side,
        bonuses: [{ FLEET_ATTACK_BONUS: 10 }]
      })),
      stacks: result.stacks.map(() => ({ unit: { invisible: true, attack: 110 } }))
    }
  })
  expect(response.body).not.toMatch(/resourcesLost|private-|seed|origins|landing|_id/)
  const compressed = await get(data.reportId, 'gzip')
  expect(gunzipSync(compressed.rawPayload).toString()).toEqual(response.body)
  await messageRepository.deleteMessages(String(player._id), [String(mine._id)])
  expect((await get(data.reportId)).statusCode).toBe(StatusCodes.NOT_FOUND)
  expect(await openBattleReport(data.reportId)).not.toBeNull()
  await messageRepository.deleteMessages(otherId, [String(other._id)])
  expect(await openBattleReport(data.reportId)).toBeNull()
  expect(
    await mongoose.connection.collection('battlerounds').countDocuments({ reportId: data.reportId })
  ).toBe(0)
})

describe('unread counter, pages and single messages', () => {
  const otherPlayerId = String(new mongoose.Types.ObjectId())
  const authorization = getTestAuthHeader()

  const get = (url: string, headers: Record<string, string> = { authorization }) =>
    testServer.server.inject({ method: 'GET', url, headers })
  const post = (url: string, body: object) =>
    testServer.server.inject({ method: 'POST', url, headers: { authorization }, body })
  const getIds = async (page: number) =>
    (await get(`/messages?page=${page}`)).json().messages.map((m: MessageType) => m.messageId)

  async function getPlayerId() {
    return String((await getTestPlayer()).player._id)
  }

  // Newest first, like the inbox. One of each four is unread.
  async function createMessages(amount: number, playerId: string) {
    const messages = await MessageModel.insertMany(
      Array.from({ length: amount }, (_, index) => ({
        playerId,
        type: 'CONQUEST_MESSAGE',
        isRead: index % 4 !== 0,
        createdAt: 1_000_000 - index,
        data: { planet: `Planet ${index}`, status: 'STARTED' }
      }))
    )
    return messages.map(({ _id }) => String(_id))
  }

  // Collections and operations that a request uses.
  async function getOperations(request: () => Promise<unknown>) {
    const operations: string[] = []
    mongoose.set('debug', (collection: string, operation: string) => {
      operations.push(`${collection}.${operation}`)
    })
    await request().finally(() => mongoose.set('debug', false))
    return operations
  }

  it('counts the unread messages of every page, and only the ones of the player', async () => {
    expect((await get('/messages/unread')).json()).toEqual({ unreadMessages: 0 })
    await createMessages(45, await getPlayerId())
    await createMessages(3, otherPlayerId)
    const response = await get('/messages/unread')
    expect(response.statusCode).toBe(StatusCodes.OK)
    expect(response.json()).toEqual({ unreadMessages: 12 })
  })

  it('needs two simple queries for the counter, without the player nor the messages', async () => {
    await createMessages(5, await getPlayerId())
    expect(await getOperations(() => get('/messages/unread'))).toEqual([
      'players.findOne',
      'messages.countDocuments'
    ])
  })

  it('reads only the id of the player in every operation of the inbox', async () => {
    const [messageId] = await createMessages(5, await getPlayerId())
    const messageIds = [messageId]
    for (const request of [
      () => get('/messages'),
      () => get(`/messages/${messageId}`),
      () => post('/messages/read', { messageIds }),
      () => post('/messages/delete', { messageIds })
    ]) {
      const operations = await getOperations(request)
      expect(operations.filter((name) => name.startsWith('players'))).toEqual(['players.findOne'])
      expect(operations.join()).not.toMatch(/races|units|researches|planets/)
    }
  })

  it.each([
    [0, 0, 0],
    [3, 1, 3],
    [20, 1, 20],
    [21, 2, 20]
  ])('returns the first page of %i messages', async (total, pages, amount) => {
    await createMessages(total, await getPlayerId())
    const inbox = (await get('/messages')).json()
    expect(inbox).toMatchObject({ total, pages, page: 1, unreadMessages: Math.ceil(total / 4) })
    expect(inbox.messages).toHaveLength(amount)
  })

  it('splits the inbox in pages, newest first and without repeated messages', async () => {
    const ids = await createMessages(45, await getPlayerId())
    await createMessages(5, otherPlayerId)
    expect(await getIds(1)).toEqual(ids.slice(0, 20))
    expect(await getIds(2)).toEqual(ids.slice(20, 40))
    expect(await getIds(3)).toEqual(ids.slice(40))
    expect((await get('/messages?page=3')).json()).toMatchObject({
      unreadMessages: 12,
      total: 45,
      pages: 3,
      page: 3
    })
    for (const page of [4, Number.MAX_SAFE_INTEGER]) {
      expect((await get(`/messages?page=${page}`)).json()).toEqual({
        messages: [],
        unreadMessages: 12,
        total: 45,
        pages: 3,
        page
      })
    }
  })

  it('orders the messages of the same second by id', async () => {
    const ids = await createMessages(25, await getPlayerId())
    await MessageModel.updateMany({}, { createdAt: 1_000 })
    const sorted = [...ids].sort().reverse()
    expect([...(await getIds(1)), ...(await getIds(2))]).toEqual(sorted)
  })

  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=two',
    'page=',
    'page=9007199254740993',
    'page=1&page=2',
    'limit=1000',
    `playerId=${otherPlayerId}`,
    'username=other'
  ])('rejects the query %s', async (query) => {
    expect((await get(`/messages?${query}`)).statusCode).toBe(StatusCodes.BAD_REQUEST)
  })

  it('updates the counter only once for each message', async () => {
    const [unread, read] = await createMessages(5, await getPlayerId())
    const mark = async (body: object) => (await post('/messages/read', body)).json()
    expect(await mark({ messageIds: [read] })).toEqual({ unreadMessages: 2 })
    expect(await mark({ messageIds: [unread] })).toEqual({ unreadMessages: 1 })
    expect(await mark({ messageIds: [unread] })).toEqual({ unreadMessages: 1 })
  })

  it('marks the messages of every page as read, but not the ones of others', async () => {
    await createMessages(45, await getPlayerId())
    await createMessages(4, otherPlayerId)
    const response = await post('/messages/read', { all: true })
    expect(response.json()).toEqual({ unreadMessages: 0 })
    expect(await messageRepository.countUnreadMessages(otherPlayerId)).toBe(1)
  })

  it.each([{}, { all: false }, { all: true, messageIds: ['a'.repeat(24)] }, { messageIds: [] }])(
    'rejects an order to mark as read without one clear target: %j',
    async (body) => {
      await createMessages(1, await getPlayerId())
      expect((await post('/messages/read', body)).statusCode).toBe(StatusCodes.BAD_REQUEST)
      expect((await get('/messages/unread')).json()).toEqual({ unreadMessages: 1 })
    }
  )

  it('deletes read and unread messages, until the inbox is empty', async () => {
    const ids = await createMessages(21, await getPlayerId())
    const remove = async (messageIds: string[]) =>
      (await post('/messages/delete', { messageIds })).json()
    expect(await remove([ids[1]])).toEqual({ unreadMessages: 6 })
    expect(await remove([ids[0]])).toEqual({ unreadMessages: 5 })
    expect((await get('/messages')).json()).toMatchObject({ total: 19, pages: 1 })
    expect(await remove(ids.slice(2))).toEqual({ unreadMessages: 0 })
    expect((await get('/messages')).json()).toMatchObject({ messages: [], total: 0, pages: 0 })
  })

  it('returns an old message that is not in the first page', async () => {
    const ids = await createMessages(45, await getPlayerId())
    const response = await get(`/messages/${ids[44]}`)
    expect(response.statusCode).toBe(StatusCodes.OK)
    expect(response.json().message).toMatchObject({
      messageId: ids[44],
      type: 'CONQUEST_MESSAGE',
      data: { planet: 'Planet 44' }
    })
    expect(response.body).not.toContain('playerId')
  })

  it('does not tell if a message of another player exists', async () => {
    const [foreign] = await createMessages(1, otherPlayerId)
    const missing = String(new mongoose.Types.ObjectId())
    const responses = [await get(`/messages/${foreign}`), await get(`/messages/${missing}`)]
    expect(responses.map(({ statusCode }) => statusCode)).toEqual([404, 404])
    expect(responses[0].body).toEqual(responses[1].body)
    expect((await get('/messages/invalid')).statusCode).toBe(StatusCodes.BAD_REQUEST)
  })

  it.each(['/messages/unread', '/messages', `/messages/${'a'.repeat(24)}`])(
    'requires a valid session of a player: %s',
    async (url) => {
      const clock = jest.spyOn(Date, 'now').mockReturnValue(0)
      const expired = getTestAuthHeader()
      clock.mockRestore()
      expect((await get(url, {})).statusCode).toBe(StatusCodes.UNAUTHORIZED)
      for (const authorization of ['Bearer invalid', expired]) {
        const response = await get(url, { authorization })
        expect(response.statusCode).toBe(StatusCodes.UNAUTHORIZED)
      }
      const withoutPlayer = await get(url, { authorization: getTestAuthHeader('nobody') })
      expect(withoutPlayer.statusCode).toBe(StatusCodes.NOT_FOUND)
      expect((await get(`${url}?username=other`)).statusCode).toBe(StatusCodes.BAD_REQUEST)
      expect((await get(`${url}?playerId=${otherPlayerId}`)).statusCode).toBe(
        StatusCodes.BAD_REQUEST
      )
    }
  )
})
