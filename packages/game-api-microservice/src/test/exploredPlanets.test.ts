import StatusCodes from 'http-status-codes'

import AllianceModel from 'game-engine/dist/infrastructure/mongodb/models/AllianceModel'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import UnitModel from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'

import { PlanetTab, PlanetType } from '../types/Planet'
import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

function request(query: string, authorization: string | undefined = getTestAuthHeader()) {
  return testServer.server.inject({
    method: 'GET',
    url: '/planets' + query,
    headers: authorization ? { authorization } : {}
  })
}

async function read(tab: PlanetTab, page = 1) {
  const response = await request(`?tab=${tab}&page=${page}`)
  expect(response.statusCode).toBe(StatusCodes.OK)
  return response.json() as { planets: PlanetType[]; total: number; pages: number }
}
const names = async (tab: PlanetTab) => (await read(tab)).planets.map(({ name }) => name)

type Changes = { ownerId?: string | null; isExplored?: boolean; isSpecial?: boolean }

async function setup() {
  const { player } = await getTestPlayer()
  const playerId = String(player._id)
  const [ally, enemy] = await PlayerModel.create(
    ['ally', 'enemy'].map((username) => ({
      ...player.toObject(),
      _id: undefined,
      user: { username, email: username + '@example.org' }
    }))
  )
  const allianceId = (
    await AllianceModel.create({
      name: 'friends',
      founder: playerId,
      members: [playerId, String(ally._id)]
    })
  )._id
  // the planets of the mocks only have to stay out of the tabs
  await PlanetModel.updateMany({}, { exploredBy: [] })
  const template = (await PlanetModel.findOne().orFail()).toObject()

  let position = 0
  const add = (
    name: string,
    { ownerId = null, isExplored = true, isSpecial = false }: Changes = {},
    coordinates = { galaxy: 2, sector: 1, system: 1 + Math.floor(position / 12) }
  ) =>
    PlanetModel.create({
      ...template,
      _id: undefined,
      name,
      ownerId,
      isSpecial,
      isPrincipal: false,
      resources: 777,
      coordinates: { ...coordinates, planet: (position++ % 12) + 1 },
      exploredBy: isExplored ? [playerId] : [String(enemy._id)]
    })
  return { playerId, allyId: String(ally._id), enemyId: String(enemy._id), allianceId, add }
}

it('puts each explored planet in the tab of its owner, and the special ones also in their own', async () => {
  const { playerId, allyId, enemyId, add } = await setup()
  await add('own', { ownerId: playerId })
  await add('ally', { ownerId: allyId })
  await add('enemy', { ownerId: enemyId })
  await add('neutral')
  await add('special enemy', { ownerId: enemyId, isSpecial: true })

  expect(await names('OWN')).toEqual(['own'])
  expect(await names('ALLY')).toEqual(['ally'])
  expect(await names('ENEMY')).toEqual(['enemy', 'special enemy'])
  expect(await names('NEUTRAL')).toEqual(['neutral'])
  expect(await names('SPECIAL')).toEqual(['special enemy'])
})

it('never shows or counts an unexplored planet', async () => {
  const { allyId, enemyId, add } = await setup()
  await add('a', { isExplored: false, isSpecial: true })
  await add('b', { isExplored: false, ownerId: enemyId })
  await add('c', { isExplored: false, ownerId: allyId })
  for (const tab of ['OWN', 'ALLY', 'ENEMY', 'NEUTRAL', 'SPECIAL'] as const) {
    expect(await read(tab)).toEqual({ planets: [], total: 0, pages: 0 })
  }

  // discovering a special planet does not say how many remain
  await add('d', { isSpecial: true })
  expect(await read('SPECIAL')).toMatchObject({ planets: [{ name: 'd' }], total: 1, pages: 1 })
})

it('follows the changes of owner and alliance', async () => {
  const { allyId, allianceId, add } = await setup()
  const { _id } = await add('planet', { ownerId: allyId })
  expect(await names('ALLY')).toEqual(['planet'])

  await AllianceModel.deleteOne({ _id: allianceId })
  expect(await names('ALLY')).toEqual([])
  expect(await names('ENEMY')).toEqual(['planet'])

  await PlanetModel.updateOne({ _id }, { ownerId: null })
  expect(await names('ENEMY')).toEqual([])
  expect(await names('NEUTRAL')).toEqual(['planet'])
})

describe('information of a planet', () => {
  const EMPTY_BUILDS = {
    troops: { queue: [] },
    spaceships: { queue: [] },
    defenses: { queue: [] }
  }

  // A planet with private data of its owner, explored by two players and under conquest.
  async function addPlanetWithSecrets(context: Awaited<ReturnType<typeof setup>>, ownerId: string) {
    const { playerId, allyId, enemyId, add } = context
    const { _id } = await add('target', { ownerId })
    const { _id: unitId } = await UnitModel.findOne().orFail()
    const conquerorId = ownerId === enemyId ? allyId : enemyId
    await PlanetModel.updateOne(
      { _id },
      {
        lastResourceProductionTime: 123_456,
        units: [unitId],
        exploredBy: [playerId, conquerorId],
        'unitBuild.troops': {
          activeBuild: {
            unitName: 'secret active build',
            amount: 3,
            executeTaskAt: 5,
            taskId: 'secret build task'
          },
          queue: [{ unitName: 'secret queue', amount: 3 }]
        },
        conquests: [{ playerId: conquerorId, startedAt: 1, endsAt: 9, taskId: 'secret conquest' }]
      }
    )
    return { conquerorId }
  }

  it.each(['ENEMY', 'ALLY'] as const)('of tab %s has only its public fields', async (tab) => {
    const context = await setup()
    const isAlly = tab === 'ALLY'
    const ownerId = isAlly ? context.allyId : context.enemyId
    const { conquerorId } = await addPlanetWithSecrets(context, ownerId)

    const { planets } = await read(tab)
    // toEqual: a new field in the response makes this test fail
    expect(planets).toEqual([
      {
        name: 'target',
        imgUrl: expect.any(String),
        coordinates: { galaxy: 2, sector: 1, system: 1, planet: 1 },
        resourceQuality: expect.any(Number),
        colonizedAt: expect.any(Number),
        ownerId,
        owner: isAlly ? { username: 'ally', allianceName: 'friends' } : { username: 'enemy' },
        conquests: [
          isAlly
            ? { conqueror: 'enemy', endsAt: 9 }
            : { conqueror: 'ally', allianceName: 'friends', endsAt: 9 }
        ],
        isExplored: true,
        isPrincipal: false,
        isSpecial: false,
        isUnderConquer: true,
        specials: [],
        // private data of the owner
        resources: 0,
        lastResourceProductionTime: 0,
        unitBuild: EMPTY_BUILDS,
        units: [],
        exploredBy: []
      }
    ])
    const body = JSON.stringify(planets)
    expect(body).not.toContain('secret')
    expect(body).not.toContain('@example.org')
    expect(body).not.toContain(conquerorId)
  })

  it('of the player keeps its private data, but not who explored it or conquers it', async () => {
    const context = await setup()
    const { conquerorId } = await addPlanetWithSecrets(context, context.playerId)

    const { planets } = await read('OWN')
    expect(planets[0]).toMatchObject({
      resources: 777,
      lastResourceProductionTime: 123_456,
      unitBuild: {
        troops: {
          activeBuild: { unitName: 'secret active build', amount: 3 },
          queue: [{ unitName: 'secret queue', amount: 3 }]
        }
      },
      conquests: [{ conqueror: 'enemy', endsAt: 9 }],
      exploredBy: []
    })
    const body = JSON.stringify(planets)
    expect(body).not.toContain('secret conquest')
    expect(body).not.toContain(conquerorId)
  })

  it('without an owner does not have one', async () => {
    const { add } = await setup()
    await add('neutral')
    const [planet] = (await read('NEUTRAL')).planets
    expect(planet.ownerId).toBeNull()
    expect(planet).not.toHaveProperty('owner')
  })
})

it('splits the planets in pages by coordinates', async () => {
  const { add } = await setup()
  for (let i = 0; i < 25; i++) {
    await add('planet ' + i)
  }
  await add('first', {}, { galaxy: 1, sector: 8, system: 10 })

  const pages = [await read('NEUTRAL', 1), await read('NEUTRAL', 2), await read('NEUTRAL', 3)]
  expect(pages.map(({ planets }) => planets.length)).toEqual([12, 12, 2])
  expect(pages.map(({ total, pages }) => [total, pages])).toEqual(Array(3).fill([26, 3]))
  const all = pages.flatMap(({ planets }) => planets.map(({ name }) => name))
  expect(all).toEqual(['first', ...Array.from({ length: 25 }, (_, i) => 'planet ' + i)])
  expect((await read('NEUTRAL', 4)).planets).toEqual([])
})

it.each([
  '',
  '?tab=ALL',
  '?tab=OWN&page=0',
  '?tab=OWN&page=1.5',
  '?tab=OWN&page=x',
  '?tab=OWN&a=1'
])('rejects the query "%s"', async (query) => {
  expect((await request(query)).statusCode).toBe(StatusCodes.BAD_REQUEST)
})

it('needs a session', async () => {
  expect((await request('?tab=OWN', '')).statusCode).toBe(StatusCodes.UNAUTHORIZED)
})
