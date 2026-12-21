import resolveBattle, { replayImpacts } from 'game-engine/dist/domain/combat/resolveBattle'
import { combatUnit } from 'game-engine/dist/domain/combat/combat'
import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import UNIVERSE_TEST_MOCK from 'game-engine/dist/test/mocks/universeMocks'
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

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

async function createTestExplorationReport(playerId: string, createdAt: number, isRead = false) {
  const { universe } = await getTestPlayer()

  return MessageModel.create({
    playerId,
    universeId: universe._id.toString(),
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
      url: `/messages?universeName=${UNIVERSE_TEST_MOCK.name}`,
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

  it('returns the fleet error messages', async () => {
    const { player, universe } = await getTestPlayer()

    const taskId = new mongoose.Types.ObjectId().toString()

    await MessageModel.create({
      playerId: player._id.toString(),
      universeId: universe._id.toString(),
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
      url: `/messages?universeName=${UNIVERSE_TEST_MOCK.name}`,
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

  it('returns a validation error without universeName', async () => {
    const response = await testServer.server.inject({
      method: 'GET',
      url: '/messages',
      headers: { authorization: getTestAuthHeader() }
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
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
        universeName: UNIVERSE_TEST_MOCK.name,
        messageIds: [message._id.toString(), otherPlayerMessage._id.toString()]
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    const { messages, unreadMessages } = JSON.parse(response.body)

    expect(unreadMessages).toEqual(0)
    expect(messages[0].isRead).toEqual(true)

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
        universeName: UNIVERSE_TEST_MOCK.name,
        messageIds: [message._id.toString(), otherPlayerMessage._id.toString()]
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.OK)

    const { messages, unreadMessages } = JSON.parse(response.body)

    expect(unreadMessages).toEqual(0)
    expect(messages).toHaveLength(0)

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
        universeName: UNIVERSE_TEST_MOCK.name,
        messageIds: ['invalid_id']
      }
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })
})

it('returns only public battle fields and restricts volley pages to the recipient', async () => {
  const { player, universe } = await getTestPlayer()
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
  const ids: string[] = []
  for (const playerId of [String(player._id), String(new mongoose.Types.ObjectId())]) {
    const message = await MessageModel.create({
      type: 'BATTLE_REPORT_MESSAGE',
      playerId,
      universeId: String(universe._id),
      createdAt: 1000,
      data: {
        planet: 'Base',
        claims: [],
        observers: [{ player: 'Observer', probe: 'Probe', playerId: 'private-id' }],
        result,
        fleetId: 'private-fleet'
      }
    })
    ids.push(String(message._id))
  }
  const headers = { authorization: getTestAuthHeader() }
  const response = await testServer.server.inject({
    method: 'GET',
    url: '/messages?universeName=' + universe.name,
    headers
  })
  expect(response.statusCode).toBe(StatusCodes.OK)
  // Mongoose omits empty casualty maps on the first two turns.
  expect(response.json().messages[0].data.result.rounds).toEqual(result.rounds)
  expect(response.json().messages).toMatchObject([
    {
      messageId: ids[0],
      type: 'BATTLE_REPORT_MESSAGE',
      data: {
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
      }
    }
  ])
  expect(response.body).not.toMatch(/private-|seed|origins|landing|_id/)
  const getPage = (messageId: string, turn = 1, page = 1) =>
    testServer.server.inject({
      method: 'GET',
      url: '/messages/volleys',
      query: { messageId, universeName: universe.name, turn: String(turn), page: String(page) },
      headers
    })
  const hits = await getPage(ids[0])
  expect(hits.statusCode).toBe(StatusCodes.OK)
  expect(hits.json()).toEqual(replayImpacts(result, 1, 1))
  expect(hits.json()).toHaveLength(2)
  expect((await getPage(ids[1])).statusCode).toBe(StatusCodes.NOT_FOUND)
  expect((await getPage(ids[0], 1, 2)).statusCode).toBe(StatusCodes.NOT_FOUND)
  expect((await getPage(ids[0], 101)).statusCode).toBe(StatusCodes.BAD_REQUEST)
  expect((await getPage(ids[0], 1, 0)).statusCode).toBe(StatusCodes.BAD_REQUEST)
  expect((await getPage('invalid')).statusCode).toBe(StatusCodes.BAD_REQUEST)
  const other = await createTestExplorationReport(String(player._id), 1000)
  expect((await getPage(String(other._id))).statusCode).toBe(StatusCodes.NOT_FOUND)
})
