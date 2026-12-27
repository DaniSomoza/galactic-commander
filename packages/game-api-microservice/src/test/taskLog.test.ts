import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import createStartResearchTask from 'game-engine/dist/application/tasks/factories/createStartResearchTask'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import PIRATE_FLEET_ATTACK_RESEARCH from 'game-engine/dist/assets/researches/pirates/pirate-fleet-attack-research'
import {
  ITask,
  TaskFlight,
  TaskResult,
  TaskStatus,
  TaskType
} from 'game-engine/dist/domain/types/ITask'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import UnitModel from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'

import { getTasksResponseType } from '../types/TaskLog'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'
import { testServer } from './helpers/testServer'

function request(query = '', authorization: string | undefined = getTestAuthHeader()) {
  return testServer.server.inject({
    method: 'GET',
    url: '/tasks' + query,
    headers: authorization ? { authorization } : {}
  })
}

async function read(query = '') {
  const response = await request(query)
  expect(response.statusCode).toBe(StatusCodes.OK)
  return response.json() as getTasksResponseType
}

function save<T extends TaskType>(task: ITask<T>, status: TaskStatus, processedAt?: number) {
  return getTaskModel().create({ ...task, status, processedAt })
}

async function setup() {
  const { player } = await getTestPlayer()
  const playerId = String(player._id)
  const research = player.race.researches.find(
    ({ name }) => name === PIRATE_FLEET_ATTACK_RESEARCH.name
  )!
  const order = (executeTaskAt?: number, owner = playerId) =>
    createStartResearchTask(owner, String(research._id), executeTaskAt)
  const home = player.planets.principal
  const hidden = await PlanetModel.findOne({ _id: { $ne: home._id } }).orFail()
  await hidden.updateOne({ exploredBy: [], name: 'SECRET_PLANET' })
  const unit = await UnitModel.findOne({ type: 'SPACESHIP' }).orFail()
  const flight: TaskFlight = {
    fromPlanetId: String(home._id),
    toPlanetId: String(hidden._id),
    fleetType: 'EXPLORE_FLEET_TYPE',
    resources: 0,
    units: [{ unitName: unit.name, amount: 3 }],
    isReturning: false
  }
  return { player, playerId, research, order, home, hidden, unit, flight }
}

it('returns the last executed tasks first, by pages, and the pending ones apart', async () => {
  const { order } = await setup()
  for (let second = 1; second <= 21; second++) {
    await save(order(), second % 2 ? 'PROCESSED' : 'ERROR', second * 1000)
  }
  await save(order(), 'CANCELLED', 22_000)
  await save(order(90_000), 'PENDING')
  await save(order(80_000), 'PENDING')

  const first = await read()
  expect(first).toMatchObject({ total: 22, pages: 2 })
  expect(first.tasks).toHaveLength(20)
  expect(first.tasks[0]).toMatchObject({ status: 'CANCELLED', processedAt: 22_000 })
  expect((await read('?page=2')).tasks.map((task) => task.processedAt)).toEqual([2000, 1000])

  expect((await read('?status=ERROR')).total).toBe(10)
  expect((await read('?category=RESEARCH')).total).toBe(22)
  expect((await read('?category=FLEET')).total).toBe(0)
  expect((await read('?status=PENDING')).tasks.map((task) => task.executeTaskAt)).toEqual([
    80_000, 90_000
  ])
  // both limits are included
  const range = await read('?from=5000&to=7000')
  expect(range.tasks.map((task) => task.processedAt)).toEqual([7000, 6000, 5000])
  expect((await read('?status=PENDING&from=85000')).total).toBe(1)
})

it('shows what a flight carried without revealing an unexplored planet', async () => {
  const { playerId, flight, unit, home } = await setup()
  await save(
    createTask({
      type: 'FINISH_FLEET_UNITS_TASK',
      data: { fleetId: String(new mongoose.Types.ObjectId()) },
      playerId,
      flight
    }),
    'PROCESSED',
    1000
  )
  const { tasks } = await read()
  expect(tasks[0].details).toMatchObject({
    fromPlanet: { name: home.name },
    toPlanet: { name: '', imgUrl: '/planets/unexplored_planet.jpeg' },
    fleetType: 'EXPLORE_FLEET_TYPE',
    units: [{ unit: { name: unit.name, requirements: { researches: [] } }, amount: 3 }]
  })
  const body = JSON.stringify(tasks)
  expect(body).not.toContain('SECRET_PLANET')
  expect(body).not.toContain(playerId)
  expect(body).not.toContain(flight.toPlanetId)
})

it('separates what the action achieved from the status of the task', async () => {
  const { playerId, flight, unit } = await setup()
  const task = createTask({
    type: 'FINISH_FLEET_UNITS_TASK',
    data: { fleetId: String(new mongoose.Types.ObjectId()) },
    playerId,
    flight
  })
  const reportId = String(new mongoose.Types.ObjectId())
  const result: TaskResult = {
    battle: 'LOST',
    outcome: 'DESTROYED',
    reportId,
    losses: [{ unitName: unit.name, amount: 3 }]
  }
  await save({ ...task, result }, 'PROCESSED', 1000)
  const { tasks } = await read()
  expect(tasks[0]).toMatchObject({
    status: 'PROCESSED',
    errorDetails: null,
    result: { ...result, losses: [{ unit: { name: unit.name }, amount: 3 }] }
  })
})

it('describes researches, builds, queues and the work that an order cancels', async () => {
  const { playerId, research, home, unit } = await setup()
  const planetId = String(home._id)
  const build = await save(
    createTask({
      type: 'FINISH_BUILD_UNITS_TASK',
      data: {
        playerId,
        planetId,
        build: {
          unitId: String(unit._id),
          unitType: 'SPACESHIP',
          amount: 2,
          duration: 5000,
          resourceCost: 300
        }
      }
    }),
    'CANCELLED',
    1000
  )
  await save(
    createTask({
      type: 'CANCEL_BUILD_UNITS_TASK',
      data: { playerId, planetId, finishTaskId: String(build._id) }
    }),
    'PROCESSED',
    2000
  )
  await save(
    createTask({
      type: 'UPDATE_RESEARCH_QUEUE',
      data: { playerId, queue: [research.name] }
    }),
    'PROCESSED',
    3000
  )
  await save(
    createTask({
      type: 'ALLIANCE_TASK',
      data: { playerId, command: { action: 'create', name: 'Wolves' } }
    }),
    'PROCESSED',
    4000
  )
  const { tasks } = await read()
  expect(tasks[0].details).toEqual({ alliance: { action: 'create', target: 'Wolves' } })
  expect(tasks[1].details.researches).toMatchObject([{ name: research.name }])
  const expected = {
    planet: { name: home.name },
    units: [{ unit: { name: unit.name }, amount: 2 }],
    resourceCost: 300,
    duration: 5000
  }
  expect(tasks[2].details).toMatchObject(expected)
  expect(tasks[3].details).toMatchObject(expected)
})

it('never shows tasks of other players nor the end of a conquest', async () => {
  const { playerId, order, home, flight } = await setup()
  const rival = String(new mongoose.Types.ObjectId())
  const rivalFlight = await save(
    createTask({
      type: 'FINISH_FLEET_UNITS_TASK',
      data: { fleetId: String(new mongoose.Types.ObjectId()) },
      playerId: rival,
      flight
    }),
    'PROCESSED',
    1000
  )
  await save(order(undefined, rival), 'PROCESSED', 1000)
  await save(
    createTask({ type: 'FINISH_CONQUEST_TASK', data: { planetId: String(home._id) } }),
    'PROCESSED',
    1000
  )
  expect(await read()).toEqual({ tasks: [], total: 0, pages: 0 })
  expect((await read('?status=PENDING')).total).toBe(0)

  // an order that points to a task of another player does not reveal it
  await save(
    createTask({
      type: 'RECALL_FLEET_TASK',
      data: { playerId, fleetId: String(rivalFlight._id), finishTaskId: String(rivalFlight._id) }
    }),
    'ERROR',
    2000
  )
  expect((await read()).tasks.map(({ details }) => details)).toEqual([{}])
})

it('rejects requests without a session or a player and invalid filters', async () => {
  expect((await request('', '')).statusCode).toBe(StatusCodes.UNAUTHORIZED)
  const stranger = getTestAuthHeader('stranger', 'stranger@test.com')
  expect((await request('', stranger)).statusCode).toBe(StatusCodes.NOT_FOUND)
  const queries = [
    '?status=ALL',
    '?category=ALL',
    '?category[$ne]=FLEET',
    '?status[$ne]=PENDING',
    '?page=0',
    '?page=1.5',
    '?page=100001',
    '?from=yesterday',
    '?from=-1',
    '?from=2000&to=1000',
    '?playerId=other'
  ]
  for (const query of queries) {
    expect([query, (await request(query)).statusCode]).toEqual([query, StatusCodes.BAD_REQUEST])
  }
})
