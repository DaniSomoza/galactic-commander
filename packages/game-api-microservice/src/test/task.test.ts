import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import createStartResearchTask from 'game-engine/dist/application/tasks/factories/createStartResearchTask'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import PIRATE_FLEET_ATTACK_RESEARCH from 'game-engine/dist/assets/researches/pirates/pirate-fleet-attack-research'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import {
  FINISH_FLEET_TASK_TYPE,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  START_RESEARCH_TASK_TYPE
} from 'game-engine/dist/domain/types/ITask'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

const OTHER_USER_AUTH_HEADER = getTestAuthHeader('other_username', 'other_user@test.com')

function getTaskRequest(taskId: string, authorization?: string) {
  return testServer.server.inject({
    method: 'GET',
    url: `/task?taskId=${taskId}`,
    headers: authorization ? { authorization } : {}
  })
}

async function createPlayerResearchTask() {
  const { player } = await getTestPlayer()

  const research = player.race.researches.find(
    ({ name }) => name === PIRATE_FLEET_ATTACK_RESEARCH.name
  )!

  const task = createStartResearchTask(player._id.toString(), research._id.toString())

  return taskRepository.createStartResearchTask(task)
}

async function createNewPlayerTask(username: string, email: string) {
  const newPlayerTask: ITask<NewPlayerTaskType> = {
    type: NEW_PLAYER_TASK_TYPE,
    data: { username, email, raceId: new mongoose.Types.ObjectId().toString() },
    status: PENDING_TASK_STATUS,
    isCancellable: false,
    executeTaskAt: null,
    processedAt: null,
    processingDuration: null,
    history: [{ taskStatus: PENDING_TASK_STATUS, updatedAt: new Date().getTime() }],
    errorDetails: null
  }

  return taskRepository.createPlayerTask(newPlayerTask)
}

describe('get task', () => {
  it('authorizes arrival polling through the fleet, including after landing', async () => {
    const { player } = await getTestPlayer()
    const fleet = await FleetModel.create({
      playerId: String(player._id),
      fromPlanet: player.planets.principal,
      toPlanet: player.planets.principal,
      fleetType: 'ATTACK_FLEET_TYPE',
      startedAt: 0,
      arriveAt: 1000,
      duration: 1000
    })
    const data = { fleetId: String(fleet._id) }
    const task = await taskRepository.saveTask(
      createTask({
        type: FINISH_FLEET_TASK_TYPE,
        data,
        executeTaskAt: 1000
      })
    )
    const poll = () => getTaskRequest(String(task._id), getTestAuthHeader())
    expect((await poll()).json().task.data).toEqual(data)
    await fleet.updateOne({ isFinished: true })
    await task.updateOne({ status: 'PROCESSED' })
    expect((await poll()).json().task.status).toBe('PROCESSED')
    await fleet.updateOne({ playerId: String(new mongoose.Types.ObjectId()) })
    expect((await poll()).statusCode).toBe(StatusCodes.NOT_FOUND)
    await fleet.deleteOne()
    expect((await poll()).statusCode).toBe(StatusCodes.NOT_FOUND)
  })

  it('hides the task of a conquest from everyone, even its beneficiary', async () => {
    const task = await taskRepository.saveTask(
      createTask({
        type: 'FINISH_CONQUEST_TASK',
        data: { planetId: String(new mongoose.Types.ObjectId()) },
        executeTaskAt: 1000
      })
    )
    const response = await getTaskRequest(String(task._id), getTestAuthHeader())
    expect(response.statusCode).toBe(StatusCodes.NOT_FOUND)
  })

  it('returns a task of the player', async () => {
    const { player } = await getTestPlayer()
    const task = await createPlayerResearchTask()

    const response = await getTaskRequest(task._id.toString(), getTestAuthHeader())

    expect(response.statusCode).toEqual(StatusCodes.OK)

    const { task: taskResponse } = JSON.parse(response.body)

    expect(taskResponse.taskId).toEqual(task._id.toString())
    expect(taskResponse.type).toEqual(START_RESEARCH_TASK_TYPE)
    expect(taskResponse.data.playerId).toEqual(player._id.toString())
  })

  it('returns the new player task of the user', async () => {
    const task = await createNewPlayerTask(
      PLAYER_TEST_1_PIRATE.user.username,
      PLAYER_TEST_1_PIRATE.user.email
    )

    const response = await getTaskRequest(task._id.toString(), getTestAuthHeader())

    expect(response.statusCode).toEqual(StatusCodes.OK)
    expect(JSON.parse(response.body).task.data.username).toEqual(PLAYER_TEST_1_PIRATE.user.username)
  })

  it('returns unauthorized without a session', async () => {
    const task = await createPlayerResearchTask()

    const response = await getTaskRequest(task._id.toString())

    expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
    expect(response.body).not.toContain(task._id.toString())
  })

  it('returns unauthorized with an invalid session token', async () => {
    const task = await createPlayerResearchTask()

    const response = await getTaskRequest(task._id.toString(), 'Bearer invalid_token')

    expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
  })

  it('returns not found for a task of another player', async () => {
    const task = await createPlayerResearchTask()

    const response = await getTaskRequest(task._id.toString(), OTHER_USER_AUTH_HEADER)

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(JSON.parse(response.body).error).toEqual('invalid task')
    expect(response.body).not.toContain('playerId')
  })

  it('does not leak the new player task (email) of another user', async () => {
    const task = await createNewPlayerTask('new_username', 'new_user_private@test.com')

    const response = await getTaskRequest(task._id.toString(), getTestAuthHeader())

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(response.body).not.toContain('new_user_private@test.com')
  })

  it('returns not found for a task that does not exist', async () => {
    const response = await getTaskRequest(
      new mongoose.Types.ObjectId().toString(),
      getTestAuthHeader()
    )

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(JSON.parse(response.body).error).toEqual('invalid task')
  })

  it('returns a validation error for an invalid task id', async () => {
    const response = await getTaskRequest('invalid_task_id', getTestAuthHeader())

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })

  it('returns a validation error without task id', async () => {
    const response = await testServer.server.inject({
      method: 'GET',
      url: '/task',
      headers: { authorization: getTestAuthHeader() }
    })

    expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
  })
})
