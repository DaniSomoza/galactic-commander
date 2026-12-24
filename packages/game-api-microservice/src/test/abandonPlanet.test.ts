import StatusCodes from 'http-status-codes'

import gameEngine from 'game-engine/dist/application/engine/game-engine'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import EngineState from 'game-engine/dist/infrastructure/mongodb/models/EngineState'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

const colony = AVAILABLE_PLANET_TEST_1.coordinates
const principal = PRINCIPAL_PLANET_TEST_1.coordinates

function abandon(body: object | undefined, authorization?: string) {
  return testServer.server.inject({
    method: 'POST',
    url: '/planet/abandon',
    headers: authorization ? { authorization } : {},
    body
  })
}

const orders = () => getTaskModel().countDocuments({ type: 'ABANDON_PLANET_TASK' })

async function addColony() {
  const { player } = await getTestPlayer()
  const planet = await PlanetModel.findOneAndUpdate(
    { coordinates: colony },
    { ownerId: String(player._id) }
  ).orFail()
  await PlayerModel.updateOne(
    { _id: player._id },
    { $addToSet: { 'planets.colonies': planet._id } }
  )
  return { playerId: String(player._id), planetId: String(planet._id) }
}

describe('/planet/abandon', () => {
  it('orders to abandon the colony in the second in which it is received', async () => {
    const { playerId, planetId } = await addColony()
    const now = getSecond(Date.now())
    await EngineState.updateOne({}, { lastProcessedTime: now - 1_000 })

    const response = await abandon({ planetCoordinates: colony }, getTestAuthHeader())
    expect(response.statusCode).toBe(StatusCodes.CREATED)
    const { task } = response.json()
    expect(task).toMatchObject({ type: 'ABANDON_PLANET_TASK', status: 'PENDING' })
    expect(task.data).toEqual({ playerId, planetId })
    expect(task.executeTaskAt).toBeGreaterThanOrEqual(now)
    expect(task.executeTaskAt).toBeLessThanOrEqual(Date.now())
    // the API only creates the task
    expect((await PlanetModel.findById(planetId))!.ownerId).toBe(playerId)

    await gameEngine()
    expect((await getTaskModel().findById(task.taskId))!.status).toBe('PROCESSED')
    expect((await PlanetModel.findById(planetId))!.ownerId).toBeNull()
  })

  it('requires a session', async () => {
    await addColony()
    const response = await abandon({ planetCoordinates: colony })
    expect(response.statusCode).toBe(StatusCodes.UNAUTHORIZED)
    expect(await orders()).toBe(0)
  })

  it('rejects invalid payloads, including schedules', async () => {
    const { playerId, planetId } = await addColony()
    for (const body of [
      undefined,
      {},
      { planetCoordinates: { ...colony, galaxy: 0 } },
      { planetCoordinates: { ...colony, planet: '1' } },
      { planetCoordinates: { galaxy: { $gt: 0 }, sector: 1, system: 1, planet: 1 } },
      { planetCoordinates: colony, executeTaskAt: Date.now() + 60_000 },
      { planetCoordinates: colony, playerId },
      { planetId }
    ]) {
      const response = await abandon(body, getTestAuthHeader())
      expect(response.statusCode).toBe(StatusCodes.BAD_REQUEST)
    }
    expect(await orders()).toBe(0)
  })

  it('rejects the principal planet', async () => {
    await PlanetModel.updateOne({ coordinates: principal }, { isPrincipal: true })
    const response = await abandon({ planetCoordinates: principal }, getTestAuthHeader())
    expect(response.statusCode).toBe(StatusCodes.BAD_REQUEST)
    expect(await orders()).toBe(0)
  })

  it('does not reveal anything about the planets of other players', async () => {
    const bodies = []
    for (const planet of [
      { ownerId: null, isPrincipal: false },
      { ownerId: 'a'.repeat(24), isPrincipal: false },
      { ownerId: 'a'.repeat(24), isPrincipal: true }
    ]) {
      await PlanetModel.updateOne({ coordinates: colony }, planet)
      const response = await abandon({ planetCoordinates: colony }, getTestAuthHeader())
      expect(response.statusCode).toBe(StatusCodes.CONFLICT)
      bodies.push(response.body)
    }
    expect(new Set(bodies).size).toBe(1)
    expect(await orders()).toBe(0)
  })
})
