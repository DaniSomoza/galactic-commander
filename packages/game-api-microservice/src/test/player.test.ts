import StatusCodes from 'http-status-codes'

import { createJWT } from 'auth-microservice/dist/lib/jwt'
import elders from 'game-engine/dist/assets/races/elders'
import pirates from 'game-engine/dist/assets/races/pirates'
import saurians from 'game-engine/dist/assets/races/saurians'
import raceRepository from 'game-engine/dist/infrastructure/mongodb/repositories/raceRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import {
  ERROR_TASK_STATUS,
  NEW_PLAYER_TASK_TYPE,
  PENDING_TASK_STATUS
} from 'game-engine/dist/domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader } from './helpers/testData'

describe('players task', () => {
  it('creates a new valid player task', async () => {
    const newPlayerData = {
      raceName: pirates.name
    }

    const userData = {
      username: 'new_test_username',
      email: 'new_test_user@email.com',
      language: 'english' as const,
      isActivated: true,
      isAdmin: false,
      isBanned: false
    }

    const authHeader = `Bearer ${createJWT(userData)}`

    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    const { task: taskCreated } = JSON.parse(response.body)

    expect(response.statusCode).toEqual(StatusCodes.CREATED)
    expect(taskCreated.type).toEqual(NEW_PLAYER_TASK_TYPE)
    expect(taskCreated.status).toEqual(PENDING_TASK_STATUS)

    const race = await raceRepository.findRaceByName(pirates.name)

    expect(taskCreated.data.username).toEqual(userData.username)
    expect(taskCreated.data.email).toEqual(userData.email)
    expect(taskCreated.data.raceId).toEqual(race!._id.toString())

    const newPlayerTask = await taskRepository.findNewPlayerTaskByUsername(userData.username)

    expect(newPlayerTask?.data.username).toBe(userData.username)
  })

  it('returns a conflict error if user is not activated', async () => {
    const newPlayerData = {
      raceName: pirates.name
    }

    const userData = {
      username: 'new_test_username',
      email: 'new_test_user@email.com',
      language: 'english' as const,
      isActivated: false,
      isAdmin: false,
      isBanned: false
    }

    const authHeader = `Bearer ${createJWT(userData)}`

    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    expect(response.statusCode).toEqual(StatusCodes.CONFLICT)
    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()
  })

  it('returns a not found error if race is invalid', async () => {
    const newPlayerData = {
      raceName: 'Invalid race'
    }

    const userData = {
      username: 'new_test_username',
      email: 'new_test_user@email.com',
      language: 'english' as const,
      isActivated: true,
      isAdmin: false,
      isBanned: false
    }

    const authHeader = `Bearer ${createJWT(userData)}`

    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()
  })

  it.each([saurians.name, elders.name])(
    'does not create a player of a race that is not available: %s',
    async (raceName) => {
      const username = 'new_test_username'
      const session = createJWT({
        username,
        email: 'new_test_user@email.com',
        language: 'english' as const,
        isActivated: true,
        isAdmin: false,
        isBanned: false
      })

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/player',
        headers: { authorization: `Bearer ${session}` },
        body: { raceName }
      })

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
      expect(response.json().error).toBe('race not available')
      expect(await taskRepository.findNewPlayerTaskByUsername(username)).toBeNull()
    }
  )

  it('returns a conflict error if a player is already created', async () => {
    const newPlayerData = {
      raceName: pirates.name
    }

    const userData = {
      username: PLAYER_TEST_1_PIRATE.user.username,
      email: 'new_test_user@email.com',
      language: 'english' as const,
      isActivated: true,
      isAdmin: false,
      isBanned: false
    }

    const authHeader = `Bearer ${createJWT(userData)}`

    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    expect(response.statusCode).toEqual(StatusCodes.CONFLICT)
    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()
  })

  it('returns a conflict error if a task player is already created', async () => {
    const newPlayerData = {
      raceName: pirates.name
    }

    const userData = {
      username: 'new_test_username',
      email: 'new_test_user@email.com',
      language: 'english' as const,
      isActivated: true,
      isAdmin: false,
      isBanned: false
    }

    const authHeader = `Bearer ${createJWT(userData)}`

    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).toBeNull()

    const response = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    // Task created
    expect(response.statusCode).toEqual(StatusCodes.CREATED)
    expect(await taskRepository.findNewPlayerTaskByUsername(userData.username)).not.toBeNull()

    const duplicatedResponse = await testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization: authHeader },
      body: newPlayerData
    })

    // duplicated task error
    expect(duplicatedResponse.statusCode).toEqual(StatusCodes.CONFLICT)
  })
})

describe('a user without player', () => {
  const username = 'new_test_username'
  const authorization = getTestAuthHeader(username, 'new_test_user@email.com')

  const order = () =>
    testServer.server.inject({
      method: 'POST',
      url: '/player',
      headers: { authorization },
      body: { raceName: pirates.name }
    })

  async function getPlayer(header = authorization) {
    const response = await testServer.server.inject({
      method: 'GET',
      url: '/player',
      headers: { authorization: header }
    })
    return { code: response.statusCode, body: JSON.parse(response.body) }
  }

  const setStatus = (taskId: string, status: string) =>
    getTaskModel().updateOne({ _id: taskId }, { status })

  it('has no task before the first order', async () => {
    const { code, body } = await getPlayer()
    expect(code).toBe(StatusCodes.NOT_FOUND)
    expect(body).toEqual({ error: 'player not found', details: { username } })
  })

  it('gets its pending or last failed order, and can order again after a failure', async () => {
    const first = JSON.parse((await order()).body).task.taskId
    expect((await getPlayer()).body.details).toEqual({ username, taskId: first })
    await setStatus(first, ERROR_TASK_STATUS)
    expect((await getPlayer()).body.details).toEqual({ username, taskId: first })

    const retried = await order()
    expect(retried.statusCode).toBe(StatusCodes.CREATED)
    const second = JSON.parse(retried.body).task.taskId
    expect((await getPlayer()).body.details).toEqual({ username, taskId: second })
    await setStatus(second, ERROR_TASK_STATUS)
    expect((await getPlayer()).body.details).toEqual({ username, taskId: second })
  })

  it('never gets the order of another user', async () => {
    await order()
    const { body } = await getPlayer(getTestAuthHeader('other_username', 'other_user@test.com'))
    expect(body.details).toEqual({ username: 'other_username' })
  })
})
