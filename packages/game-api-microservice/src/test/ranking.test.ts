import mongoose from 'mongoose'

import { IPoint } from 'game-engine/dist/domain/types/IPoint'
import AllianceModel from 'game-engine/dist/infrastructure/mongodb/models/AllianceModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import PointModel from 'game-engine/dist/infrastructure/mongodb/models/PointModel'
import rankingRepository from 'game-engine/dist/infrastructure/mongodb/repositories/rankingRepository'

import { getRankingResponseType } from '../types/Ranking'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'
import { testServer } from './helpers/testServer'

let now = 1_800_000_000_000

beforeEach(async () => {
  // each test starts without the cache of the previous one
  now += 60_000
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  await PointModel.deleteMany({})
})
afterEach(() => {
  mongoose.set('debug', false)
  jest.restoreAllMocks()
})

const request = (query = '', authorization: string | undefined = getTestAuthHeader()) =>
  testServer.server.inject({
    method: 'GET',
    url: `/ranking${query}`,
    headers: authorization ? { authorization } : {}
  })

async function getRanking(query = ''): Promise<getRankingResponseType> {
  const response = await request(query)
  expect(response.statusCode).toBe(200)
  return response.json()
}

async function addPlayer(username: string) {
  const { player } = await getTestPlayer()
  const _id = new mongoose.Types.ObjectId()
  await PlayerModel.collection.insertOne({
    ...player.toObject({ depopulate: true }),
    _id,
    user: { username, email: `${username}@example.org` }
  } as never)
  return String(_id)
}

const addPoints = (
  playerId: string,
  points: number,
  type: IPoint['type'] = 'Unit',
  second = 1_000
) =>
  PointModel.create({
    playerId,
    points,
    type,
    second,
    taskId: 'secret-task',
    sourceId: 'secret-source',
    sourceName: 'secret-name'
  })

it('needs a session and a valid page', async () => {
  expect((await request('', '')).statusCode).toBe(401)
  expect((await request('', 'Bearer invalid')).statusCode).toBe(401)
  for (const query of ['?page=0', '?page=-1', '?page=1.5', '?page=all', '?username=other']) {
    expect((await request(query)).statusCode).toBe(400)
  }
})

it('adds the points by type and includes the players without points or alliance', async () => {
  const { player } = await getTestPlayer()
  const rival = await addPlayer('rival')
  await AllianceModel.create({ name: 'Orion', founder: rival, members: [rival] })
  await addPoints(rival, 100, 'Research')
  await addPoints(rival, 25, 'Research')
  await addPoints(rival, 30, 'Unit')
  await addPoints(rival, 7, 'Battle')

  const response = await request()
  expect(response.json()).toEqual({
    players: [
      {
        position: 1,
        username: 'rival',
        raceName: player.race.name,
        allianceName: 'Orion',
        points: { total: 162, researches: 125, units: 30, battles: 7 }
      },
      {
        position: 2,
        username: player.user.username,
        raceName: player.race.name,
        points: { total: 0, researches: 0, units: 0, battles: 0 }
      }
    ],
    position: 2,
    ownPage: 1,
    total: 2,
    pages: 1
  })
  expect(response.body).not.toMatch(/secret|@|_id/)
})

it('puts first who reached the score first, and then goes by name', async () => {
  const late = await addPlayer('a-late')
  const early = await addPlayer('b-early')
  const same = await addPlayer('c-same')
  await addPlayer('d-empty')
  await addPoints(late, 60, 'Unit', 1_000)
  await addPoints(late, 40, 'Unit', 9_000)
  await addPoints(same, 100, 'Unit', 5_000)
  await addPoints(early, 100, 'Unit', 5_000)

  const names = (await getRanking()).players.map(({ username }) => username)
  expect(names.slice(0, 3)).toEqual(['b-early', 'c-same', 'a-late'])
  expect(names).toHaveLength(5)
})

it('has 20 players per page, without repeating any, and the own position in all of them', async () => {
  const { player } = await getTestPlayer()
  for (let i = 0; i < 44; i++) {
    // groups of tied players
    await addPoints(await addPlayer(`player-${i}`), 100 + (i % 3))
  }
  const pages = [await getRanking(), await getRanking('?page=2'), await getRanking('?page=3')]
  expect(pages.map(({ players }) => players.length)).toEqual([20, 20, 5])
  for (const page of pages) {
    expect(page).toMatchObject({ position: 45, ownPage: 3, total: 45, pages: 3 })
  }
  const all = pages.flatMap(({ players }) => players)
  expect(all.map(({ position }) => position)).toEqual(all.map((_, i) => i + 1))
  expect(new Set(all.map(({ username }) => username)).size).toBe(45)
  expect(all[44].username).toBe(player.user.username)
  expect((await getRanking('?page=4')).players).toEqual([])

  // the order does not change when it is calculated again
  now += 60_000
  expect(await getRanking('?page=2')).toEqual(pages[1])
})

it('shares the ranking for a minute, but not an error', async () => {
  const read = jest.spyOn(rankingRepository, 'getRanking')
  read.mockRejectedValueOnce(new Error('database down'))
  expect((await request()).statusCode).toBe(500)
  await Promise.all([getRanking(), getRanking('?page=2')])
  expect(read).toHaveBeenCalledTimes(2)

  // a player created meanwhile does not have a position yet
  await addPlayer('newcomer')
  const response = await request('', getTestAuthHeader('newcomer', 'newcomer@example.org'))
  expect(response.json()).toMatchObject({ position: null, ownPage: null, total: 1 })
  now += 60_000
  expect((await getRanking()).total).toBe(2)
})

it('gives each player their own position with the same ranking', async () => {
  const { player } = await getTestPlayer()
  const rival = await addPlayer('rival')
  await addPoints(rival, 100)
  const read = jest.spyOn(rankingRepository, 'getRanking')
  const own = (await request()).json()
  const other = (await request('', getTestAuthHeader('rival', 'rival@example.org'))).json()
  expect(own).toMatchObject({ position: 2, ownPage: 1 })
  expect(own.players[1].username).toBe(player.user.username)
  expect(other).toEqual({ ...own, position: 1 })
  expect(read).toHaveBeenCalledTimes(1)
})

it('needs a player, also when the ranking is saved', async () => {
  await getRanking()
  const response = await request('', getTestAuthHeader('nobody', 'nobody@example.org'))
  expect(response.statusCode).toBe(404)
  expect(response.json()).toMatchObject({ error: 'invalid player' })
})

it('only checks that the player exists when the ranking is saved', async () => {
  await getRanking()
  const queries: string[] = []
  mongoose.set('debug', (collection: string, method: string) => {
    queries.push(`${collection}.${method}`)
  })
  await getRanking('?page=2')
  expect(queries).toEqual(['players.findOne'])
})
