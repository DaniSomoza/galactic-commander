import StatusCodes from 'http-status-codes'
import { Types } from 'mongoose'

import gameEngine from 'game-engine/dist/application/engine/game-engine'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import {
  FINISH_FLEET_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE
} from 'game-engine/dist/domain/types/ITask'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import EngineState from 'game-engine/dist/infrastructure/mongodb/models/EngineState'
import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'
import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceSpaceshipUnit } from 'game-engine/dist/test/mocks/unitMocks'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

const id = () => new Types.ObjectId().toString()

function post(url: string, body: object | undefined, authorization?: string) {
  return testServer.server.inject({
    method: 'POST',
    url,
    headers: authorization ? { authorization } : {},
    body
  })
}

const RECALL = '/fleet/recall'
const STOP = '/fleet/explorePlanet/stop'
const orders = () =>
  getTaskModel().countDocuments({ type: { $in: ['RECALL_FLEET_TASK', 'STOP_EXPLORATION_TASK'] } })

// a flight that left ten seconds ago and arrives in one hour
async function createFlight(playerId: string, changes: object = {}) {
  const startedAt = getSecond(Date.now()) - 10_000
  const arriveAt = startedAt + 3_600_000
  const units = await unitRepository.findUnits()
  const fromPlanet = await planetRepository.findPlanetByCoordinates(
    PRINCIPAL_PLANET_TEST_1.coordinates
  )
  const toPlanet = await planetRepository.findPlanetByCoordinates(
    AVAILABLE_PLANET_TEST_1.coordinates
  )
  const fleetId = new Types.ObjectId()
  const finish = await taskRepository.saveTask(
    createTask({
      type: FINISH_FLEET_TASK_TYPE,
      data: { fleetId: String(fleetId) },
      executeTaskAt: arriveAt
    })
  )
  await FleetModel.create({
    _id: fleetId,
    playerId,
    units: [
      { unit: units.find(({ name }) => name === testRaceSpaceshipUnit.name)!._id, amount: 3 }
    ],
    isReturning: false,
    isFinished: false,
    fromPlanet: fromPlanet!._id,
    toPlanet: toPlanet!._id,
    startedAt,
    arriveAt,
    duration: arriveAt - startedAt,
    fleetType: 'ATTACK_FLEET_TYPE',
    resources: 0,
    taskId: String(finish._id),
    ...changes
  })
  return { fleetId: String(fleetId), taskId: String(finish._id) }
}

describe('/fleet/recall', () => {
  it.each([
    ['as shown', (value: string) => value],
    ['in upper case', (value: string) => value.toUpperCase()]
  ])('recalls the flight with its ID %s', async (_, transform) => {
    const { player } = await getTestPlayer()
    const playerId = String(player._id)
    const { fleetId, taskId } = await createFlight(playerId)
    await EngineState.updateOne({}, { lastProcessedTime: getSecond(Date.now()) })

    const response = await post(RECALL, { taskId: transform(taskId) }, getTestAuthHeader())
    expect(response.statusCode).toBe(StatusCodes.CREATED)
    const { task } = response.json()
    expect(task).toMatchObject({ type: 'RECALL_FLEET_TASK', status: 'PENDING' })
    expect(task.data).toEqual({ playerId, fleetId, finishTaskId: taskId })
    // the API only creates the task
    expect((await FleetModel.findById(fleetId))!.isFinished).toBe(false)

    await gameEngine()
    expect((await getTaskModel().findById(task.taskId))!.status).toBe('PROCESSED')
    expect((await FleetModel.findById(fleetId))!.isFinished).toBe(true)
    expect(await FleetModel.countDocuments({ isRecalled: true, isFinished: false })).toBe(1)
  })
})

it('turns off the automatic exploration without changing the flight', async () => {
  const { player } = await getTestPlayer()
  const playerId = String(player._id)
  const flight = { fleetType: 'EXPLORE_FLEET_TYPE', isAutomatic: true }
  const { fleetId, taskId } = await createFlight(playerId, flight)
  await EngineState.updateOne({}, { lastProcessedTime: getSecond(Date.now()) })

  const response = await post(STOP, { taskId }, getTestAuthHeader())
  expect(response.statusCode).toBe(StatusCodes.CREATED)
  const { task } = response.json()
  expect(task).toMatchObject({ type: 'STOP_EXPLORATION_TASK', status: 'PENDING' })
  expect(task.data).toEqual({ playerId, fleetId, finishTaskId: taskId })
  // the API only creates the task
  expect((await FleetModel.findById(fleetId))!.isAutomatic).toBe(true)

  await gameEngine()
  expect((await getTaskModel().findById(task.taskId))!.status).toBe('PROCESSED')
  expect(await FleetModel.findById(fleetId)).toMatchObject({
    isAutomatic: false,
    isFinished: false,
    taskId
  })
})

describe.each([RECALL, STOP])('orders for a flight: %s', (url) => {
  it('requires a session', async () => {
    const { player } = await getTestPlayer()
    const { taskId } = await createFlight(String(player._id))
    expect((await post(url, { taskId })).statusCode).toBe(StatusCodes.UNAUTHORIZED)
    expect(await orders()).toBe(0)
  })

  it('rejects invalid payloads, including schedules', async () => {
    const { player } = await getTestPlayer()
    const { taskId, fleetId } = await createFlight(String(player._id))
    for (const body of [
      undefined,
      {},
      { taskId: 'invalid' },
      { taskId: { $ne: null } },
      { taskId, executeTaskAt: Date.now() + 60_000 },
      { taskId, playerId: id() },
      { taskId, fleetId }
    ]) {
      expect((await post(url, body, getTestAuthHeader())).statusCode).toBe(StatusCodes.BAD_REQUEST)
    }
    expect(await orders()).toBe(0)
  })

  it('returns the same error for foreign, missing and other tasks', async () => {
    const { player } = await getTestPlayer()
    const foreign = await createFlight(id())
    const research = await taskRepository.saveTask(
      createTask({
        type: FINISH_RESEARCH_TASK_TYPE,
        data: {
          playerId: String(player._id),
          researchId: id(),
          researchDuration: 1_000,
          researchResourceCost: 100
        },
        executeTaskAt: 1_000
      })
    )
    for (const taskId of [
      foreign.taskId,
      foreign.taskId.toUpperCase(),
      String(research._id),
      id()
    ]) {
      const response = await post(url, { taskId }, getTestAuthHeader())
      expect(response.statusCode).toBe(StatusCodes.NOT_FOUND)
      expect(response.json().error).toBe('invalid task')
    }
    expect(await orders()).toBe(0)
  })
})
