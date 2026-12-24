import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import {
  FINISH_BUILD_UNITS_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE
} from 'game-engine/dist/domain/types/ITask'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'

import { testServer } from './helpers/testServer'
import { getTestAuthHeader, getTestPlayer } from './helpers/testData'

const id = () => new mongoose.Types.ObjectId().toString()

async function createFinishTasks(playerId: string) {
  const research = await taskRepository.saveTask(
    createTask({
      type: FINISH_RESEARCH_TASK_TYPE,
      data: { playerId, researchId: id(), researchDuration: 1_000, researchResourceCost: 100 },
      executeTaskAt: 1_000
    })
  )
  const build = await taskRepository.saveTask(
    createTask({
      type: FINISH_BUILD_UNITS_TASK_TYPE,
      data: {
        playerId,
        planetId: id(),
        build: { unitId: id(), unitType: 'TROOP', amount: 1, duration: 1_000, resourceCost: 100 }
      },
      executeTaskAt: 1_000
    })
  )
  return { '/research/cancel': research, '/units/cancel': build }
}

function post(url: string, body: object, authorization?: string) {
  return testServer.server.inject({
    method: 'POST',
    url,
    headers: authorization ? { authorization } : {},
    body
  })
}

const urls = ['/research/cancel', '/units/cancel'] as const

describe.each(urls)('%s', (url) => {
  const pendingCancels = () => getTaskModel().countDocuments({ type: /^CANCEL_/ })

  it('creates an immediate order without changing the active work', async () => {
    const { player } = await getTestPlayer()
    const playerId = String(player._id)
    const finish = (await createFinishTasks(playerId))[url]
    const taskId = String(finish._id)

    const response = await post(url, { taskId }, getTestAuthHeader())

    expect(response.statusCode).toBe(StatusCodes.CREATED)
    const { task } = response.json()
    expect(task).toMatchObject({
      type: url === '/research/cancel' ? 'CANCEL_RESEARCH_TASK' : 'CANCEL_BUILD_UNITS_TASK',
      status: 'PENDING',
      executeTaskAt: null,
      data: { playerId, finishTaskId: taskId }
    })
    if (finish.type === FINISH_BUILD_UNITS_TASK_TYPE) {
      expect(task.data.planetId).toBe((finish.data as { planetId: string }).planetId)
    }
    expect((await getTaskModel().findById(taskId))!.status).toBe('PENDING')
  })

  it('hides the work of other players and tasks of another type', async () => {
    const { player } = await getTestPlayer()
    const foreign = (await createFinishTasks(id()))[url]
    const own = await createFinishTasks(String(player._id))
    const wrongType = own[urls.find((other) => other !== url)!]
    for (const taskId of [String(foreign._id), String(wrongType._id), id()]) {
      const response = await post(url, { taskId }, getTestAuthHeader())
      expect(response.statusCode).toBe(StatusCodes.NOT_FOUND)
      expect(response.json().error).toBe('invalid task')
    }
    expect(await pendingCancels()).toBe(0)
  })

  it('requires a session', async () => {
    const { player } = await getTestPlayer()
    const finish = (await createFinishTasks(String(player._id)))[url]
    for (const authorization of [undefined, 'Bearer invalid_token']) {
      const response = await post(url, { taskId: String(finish._id) }, authorization)
      expect(response.statusCode).toBe(StatusCodes.UNAUTHORIZED)
    }
    expect(await pendingCancels()).toBe(0)
  })

  it('rejects invalid payloads, including schedules', async () => {
    const taskId = id()
    for (const body of [
      {},
      { taskId: 'invalid' },
      { taskId: { $ne: null } },
      { taskId, executeTaskAt: Date.now() + 60_000 },
      { taskId, playerId: id() }
    ]) {
      const response = await post(url, body, getTestAuthHeader())
      expect(response.statusCode).toBe(StatusCodes.BAD_REQUEST)
    }
    expect(await pendingCancels()).toBe(0)
  })
})
