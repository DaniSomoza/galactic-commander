import mongoose from 'mongoose'

import { NEW_PLAYER_TASK_TYPE, TaskStatus } from 'game-engine/dist/domain/types/ITask'
import EngineFailureModel from 'game-engine/dist/infrastructure/mongodb/models/EngineFailureModel'
import EngineState from 'game-engine/dist/infrastructure/mongodb/models/EngineState'
import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import engineStatsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/engineStatsRepository'
import { IEngineFailure, SecondStats } from 'game-engine/dist/domain/types/IEngineStats'

import { ServerStatusType } from '../types/ServerStatus'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'
import { testServer } from './helpers/testServer'

const HOUR = 3_600_000
let now = 1_800_000_000_000

beforeEach(async () => {
  // each test starts without the cache of the previous one
  now += HOUR * 1_000
  jest.spyOn(Date, 'now').mockImplementation(() => now)
  await setClock(now)
})
afterEach(() => {
  jest.restoreAllMocks()
})

const setClock = (lastProcessedTime: number) => EngineState.updateOne({}, { lastProcessedTime })

const request = (authorization?: string) =>
  testServer.server.inject({
    method: 'GET',
    url: '/server-status',
    headers: authorization ? { authorization } : {}
  })

async function getStatus(): Promise<ServerStatusType> {
  // the session of the tests is created with the mocked clock
  const response = await request(getTestAuthHeader())
  expect(response.statusCode).toBe(200)
  return JSON.parse(response.body).status
}

function addTask(executeTaskAt: number | null, status: TaskStatus = 'PENDING') {
  return getTaskModel().create({
    type: NEW_PLAYER_TASK_TYPE,
    data: { username: 'secret', email: 'secret@example.com', raceId: 'a'.repeat(24) },
    status,
    isCancellable: false,
    executeTaskAt,
    createdAt: new Date(now)
  })
}

const failure = (_id: string, attempts: number, lastFailedAt = now): IEngineFailure => ({
  _id,
  type: NEW_PLAYER_TASK_TYPE,
  error: 'TypeError',
  attempts,
  firstFailedAt: now - HOUR,
  lastFailedAt
})

const second = (durationMs: number): SecondStats => ({
  second: now,
  startedAt: now,
  durationMs,
  lagStartMs: 0,
  lagEndMs: durationMs,
  tasks: 1,
  tasksByType: { NEW_PLAYER_TASK: 1 },
  rejected: 0,
  retries: 0,
  battles: 0,
  battlePlayers: 0,
  battleUnits: 0
})

const addHour = (_id: number, durationMs: number) =>
  engineStatsRepository.addToHour({
    _id,
    processed: 3,
    rejected: 1,
    failedCycles: 0,
    seconds: 1,
    totalMs: durationMs,
    slowSeconds: 0,
    histogram: { 0: 1 },
    longest: { value: durationMs, second: _id },
    maxLag: { value: durationMs, second: _id },
    mostTasks: { value: 4, second: _id },
    slowest: [second(durationMs)]
  })

it('needs a session', async () => {
  expect((await request()).statusCode).toBe(401)
  expect((await request('Bearer invalid')).statusCode).toBe(401)
})

it('is right without any data', async () => {
  const empty = {
    processed: 0,
    rejected: 0,
    failedCycles: 0,
    seconds: 0,
    slowSeconds: 0,
    meanMs: 0,
    p95Ms: 0,
    p99Ms: 0,
    failedTasks: 0,
    slowest: []
  }
  expect(await getStatus()).toEqual({
    checkedAt: now,
    health: 'OK',
    lastProcessedTime: now,
    lagMs: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    failingTasks: [],
    blocked: { fleets: 0, researches: 0, builds: 0 },
    lastDay: empty,
    total: empty
  })
})

it('shows the lag of a stopped engine, and its recovery', async () => {
  await addTask(now + 1_000)
  now += 2_500
  expect(await getStatus()).toMatchObject({ health: 'OK', lagMs: 2_000, overdueTasks: 0 })
  now += 7_500
  expect(await getStatus()).toMatchObject({
    health: 'WARNING',
    lagMs: 10_000,
    pendingTasks: 1,
    overdueTasks: 1
  })
  now += 21_000
  expect(await getStatus()).toMatchObject({ health: 'CRITICAL', lagMs: 31_000 })
  await setClock(now)
  now += 5_000
  await setClock(now)
  expect(await getStatus()).toMatchObject({ health: 'OK', lagMs: 0 })
})

it('counts the orders without date and ignores the finished and future tasks', async () => {
  await addTask(null)
  await addTask(now - HOUR, 'PROCESSED')
  await addTask(now + HOUR)
  now += 5_000
  await setClock(now)
  expect(await getStatus()).toMatchObject({ pendingTasks: 2, overdueTasks: 1 })
})

it('shows the tasks that fail repeatedly while they are pending, without their data', async () => {
  const blocked = (await addTask(now))._id.toString()
  const recovered = (await addTask(now, 'PROCESSED'))._id.toString()
  const first = (await addTask(now))._id.toString()
  await EngineFailureModel.insertMany([
    failure(blocked, 3),
    failure(recovered, 9, now - 48 * HOUR),
    failure(first, 2)
  ])
  const response = await request(getTestAuthHeader())
  const { status } = JSON.parse(response.body)
  expect(status.health).toBe('CRITICAL')
  expect(status.failingTasks).toEqual([
    {
      taskId: blocked,
      type: NEW_PLAYER_TASK_TYPE,
      error: 'TypeError',
      attempts: 3,
      firstFailedAt: now - HOUR,
      lastFailedAt: now
    }
  ])
  expect(status.lastDay.failedTasks).toBe(2)
  expect(status.total.failedTasks).toBe(3)
  expect(response.body).not.toContain('secret')
})

it('detects the fleets, researches and builds that will not finish', async () => {
  const { player } = await getTestPlayer()
  const planet = player.planets.principal
  const work = (executeTaskAt: number) => ({
    executeTaskAt,
    taskId: new mongoose.Types.ObjectId().toString()
  })
  const flight = (arriveAt: number, changes = {}) => ({
    playerId: player._id.toString(),
    units: [],
    isReturning: false,
    isFinished: false,
    fromPlanet: planet._id,
    toPlanet: planet._id,
    arriveAt,
    startedAt: now - HOUR,
    duration: HOUR,
    fleetType: 'EXPLORE_FLEET_TYPE',
    resources: 0,
    ...changes
  })
  await FleetModel.insertMany([
    flight(now - 1_000),
    flight(now + 1_000),
    flight(now - 1_000, { isFinished: true }),
    flight(now - 1_000, { isStationed: true })
  ])
  const setWork = async (executeTaskAt: number) => {
    await PlayerModel.collection.updateOne(
      { _id: player._id },
      { $set: { 'researches.activeResearch': work(executeTaskAt) } }
    )
    await PlanetModel.collection.updateOne(
      { _id: planet._id },
      {
        $set: {
          'unitBuild.troops.activeBuild': work(executeTaskAt),
          'unitBuild.defenses.activeBuild': work(executeTaskAt)
        }
      }
    )
  }
  await setWork(now - 1_000)
  expect((await getStatus()).blocked).toEqual({ fleets: 1, researches: 1, builds: 2 })

  // with the engine stopped nothing is blocked: it will finish when the engine returns
  await setWork(now + 1_000)
  now += 60_000
  expect(await getStatus()).toMatchObject({
    health: 'CRITICAL',
    blocked: { fleets: 1, researches: 0, builds: 0 }
  })
})

it('separates the last day from the whole game', async () => {
  await addHour(now - 48 * HOUR, 900)
  await addHour(now - HOUR, 4)
  const { lastDay, total } = await getStatus()
  expect(lastDay).toMatchObject({ processed: 3, seconds: 1, meanMs: 4, p95Ms: 4 })
  expect(lastDay.slowest).toEqual([second(4)])
  expect(total).toMatchObject({
    processed: 6,
    rejected: 2,
    meanMs: 452,
    longest: { value: 900, second: now - 48 * HOUR }
  })
  expect(total.slowest.map(({ durationMs }) => durationMs)).toEqual([900, 4])
})

it('shares the answer for some seconds, but not an error', async () => {
  const read = jest.spyOn(engineStatsRepository, 'countPendingTasks')
  read.mockRejectedValueOnce(new Error('database down'))
  expect((await request(getTestAuthHeader())).statusCode).toBe(500)
  await Promise.all([getStatus(), getStatus()])
  await getStatus()
  expect(read).toHaveBeenCalledTimes(2)
  now += 5_000
  await getStatus()
  expect(read).toHaveBeenCalledTimes(3)
})
