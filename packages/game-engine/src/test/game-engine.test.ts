import processUniverse from '../application/engine/processUniverse'
import { PROCESSING_LOCK_DURATION } from '../application/engine/processTasks'
import UniverseModel from '../infrastructure/mongodb/models/UniverseModel'
import getSecond from '../domain/shared/getSecond'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import universeRepository from '../infrastructure/mongodb/repositories/universeRepository'
import UNIVERSE_TEST_MOCK from './mocks/universeMocks'
import { TASK_HANDLER } from '../application/tasks/taskRegistry'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import GameEngineError from '../domain/errors/GameEngineError'
import {
  ERROR_TASK_STATUS,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS
} from '../domain/types/ITask'

const originalHandler = TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler

describe('game-engine', () => {
  beforeEach(() => {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = jest.fn()
  })

  afterEach(() => {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = originalHandler
    jest.restoreAllMocks()
  })

  it('sets universe as processed', async () => {
    const testUniverse = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)

    expect(testUniverse?.isProcessingInProgress).toBe(false)

    const timestamp = new Date().getTime()
    const currentSecond = getSecond(timestamp)

    await processUniverse(testUniverse!)

    const testUniverseProcessed = await universeRepository.findUniverseByName(
      UNIVERSE_TEST_MOCK.name
    )

    expect(testUniverseProcessed?.isProcessingInProgress).toBe(false)
    expect(testUniverseProcessed?.lastProcessedTime).toBe(currentSecond)
  })

  it('process a valid task', async () => {
    const testUniverse = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)

    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const fakeTask = createFakeTask(testUniverse!._id.toString())

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(fakeTask)

    const timestamp = new Date().getTime()
    const currentSecond = getSecond(timestamp)

    const tasks = await taskRepository.getPendingTasks(testUniverse!._id, currentSecond)

    const testTask = tasks[0]

    expect(testTask.status).toBe(PENDING_TASK_STATUS)
    expect(testTask.isCancellable).toBe(false)
    expect(testTask.processingDuration).toBeNull()
    expect(testTask.processedAt).toBeNull()
    expect(fakeTaskHandler).not.toHaveBeenCalled()

    await processUniverse(testUniverse!)

    const tasksProcessed = await taskRepository.findTaskById(testTask._id)

    expect(fakeTaskHandler).toHaveBeenCalled()
    expect(tasksProcessed!.status).toBe(PROCESSED_TASK_STATUS)
    expect(tasksProcessed!.isCancellable).toBe(false)
    expect(tasksProcessed!.processingDuration).toBeGreaterThanOrEqual(0)
    expect(tasksProcessed!.processedAt).toBe(UNIVERSE_TEST_MOCK.lastProcessedTime)
    expect(tasksProcessed!.errorDetails).toBeNull()
  })

  it('process an invalid task', async () => {
    const testUniverse = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)

    const fakeTaskHandler = jest.fn().mockImplementation(() => {
      throw new GameEngineError('INVALID_RACE')
    })

    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const fakeTask = createFakeTask(testUniverse!._id.toString())

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(fakeTask)

    const timestamp = new Date().getTime()
    const currentSecond = getSecond(timestamp)

    const tasks = await taskRepository.getPendingTasks(testUniverse!._id, currentSecond)

    const testTask = tasks[0]

    expect(testTask.status).toBe(PENDING_TASK_STATUS)
    expect(testTask.isCancellable).toBe(false)
    expect(testTask.processingDuration).toBeNull()
    expect(testTask.processedAt).toBeNull()

    await processUniverse(testUniverse!)

    const tasksProcessed = await taskRepository.findTaskById(testTask._id)

    expect(tasksProcessed!.status).toBe(ERROR_TASK_STATUS)
    expect(tasksProcessed!.isCancellable).toBe(false)
    expect(tasksProcessed!.processingDuration).toBeGreaterThanOrEqual(0)
    expect(tasksProcessed!.processedAt).toBe(UNIVERSE_TEST_MOCK.lastProcessedTime)
    expect(tasksProcessed!.errorDetails).toBe('invalid race')
  })
})

describe('universe processing lock', () => {
  afterEach(() => {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = originalHandler
    jest.restoreAllMocks()
  })

  async function createTestTask() {
    const testUniverse = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
    const taskModel = getTaskModel<NewPlayerTaskType>()
    const task = await taskModel.create(createFakeTask(testUniverse._id.toString()))
    return { testUniverse, task }
  }

  it('does not process a universe locked by another engine cycle', async () => {
    const { testUniverse, task } = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const now = new Date().getTime()
    await universeRepository.acquireProcessingLock(
      testUniverse._id,
      'other-engine-cycle',
      now,
      PROCESSING_LOCK_DURATION
    )

    await processUniverse(testUniverse)

    expect(fakeTaskHandler).not.toHaveBeenCalled()
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PENDING_TASK_STATUS)

    // the lock of the other cycle is not released
    const lockedUniverse = await universeRepository.findUniverseById(testUniverse._id.toString())
    expect(lockedUniverse!.isProcessingInProgress).toBe(true)
    expect(lockedUniverse!.processingLockId).toBe('other-engine-cycle')
  })

  it('processes a universe with an expired lock', async () => {
    const { testUniverse, task } = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    // the engine crashed while it was processing the universe
    const expiredLockTime = new Date().getTime() - PROCESSING_LOCK_DURATION - 1
    await universeRepository.acquireProcessingLock(
      testUniverse._id,
      'crashed-engine-cycle',
      expiredLockTime,
      PROCESSING_LOCK_DURATION
    )

    await processUniverse(testUniverse)

    expect(fakeTaskHandler).toHaveBeenCalledTimes(1)
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PROCESSED_TASK_STATUS)

    const processedUniverse = await universeRepository.findUniverseById(testUniverse._id.toString())
    expect(processedUniverse!.isProcessingInProgress).toBe(false)
    expect(processedUniverse!.processingLockId).toBeNull()
    expect(processedUniverse!.processingLockExpiresAt).toBeNull()
  })

  it('processes a universe locked without expiration (previous engine versions)', async () => {
    const { testUniverse } = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    await UniverseModel.updateOne({ _id: testUniverse._id }, { isProcessingInProgress: true })

    await processUniverse(testUniverse)

    expect(fakeTaskHandler).toHaveBeenCalledTimes(1)
  })

  it('processes the tasks only once when two engine cycles run at the same time', async () => {
    const { testUniverse, task } = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const sameUniverse = (await universeRepository.findUniverseById(testUniverse._id.toString()))!

    await Promise.all([processUniverse(testUniverse), processUniverse(sameUniverse)])

    expect(fakeTaskHandler).toHaveBeenCalledTimes(1)

    const processedTask = await taskRepository.findTaskById(task._id)
    expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processedTask!.history).toHaveLength(2)
  })

  it('releases the lock without updating the last processed time if the processing fails', async () => {
    const { testUniverse, task } = await createTestTask()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = jest.fn()
    jest.spyOn(console, 'error').mockImplementation(() => {})

    // a database error while the universe is processed
    jest
      .spyOn(universeRepository, 'renewProcessingLock')
      .mockRejectedValueOnce(new Error('test database error'))

    await expect(processUniverse(testUniverse)).resolves.toBeUndefined()

    const universe = await universeRepository.findUniverseById(testUniverse._id.toString())
    expect(universe!.isProcessingInProgress).toBe(false)
    expect(universe!.processingLockId).toBeNull()
    expect(universe!.lastProcessedTime).toBe(UNIVERSE_TEST_MOCK.lastProcessedTime)

    // the task was processed before the error (its transaction was committed)
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PROCESSED_TASK_STATUS)
  })

  it('runs a newly scheduled overdue task before later work in the same cycle', async () => {
    const { testUniverse, task } = await createTestTask()
    const model = getTaskModel<NewPlayerTaskType>()
    const scheduled = (executeTaskAt: number) =>
      model.create({
        ...createFakeTask(testUniverse._id.toString()),
        executeTaskAt
      })
    await scheduled(3000)
    const seconds: number[] = []
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = async (current, second) => {
      seconds.push(second)
      if (current._id.equals(task._id)) {
        await scheduled(2000)
      }
      return []
    }

    await processUniverse(testUniverse)
    expect(seconds).toEqual([1000, 2000, 3000])
    expect(await model.countDocuments({ status: PROCESSED_TASK_STATUS })).toBe(3)
  })

  it('includes tasks due exactly now and excludes future tasks', async () => {
    const { testUniverse, task } = await createTestTask()
    task.executeTaskAt = 2000
    await task.save()
    expect(await taskRepository.getPendingTasks(testUniverse._id, 1000)).toHaveLength(0)
    expect(await taskRepository.getPendingTasks(testUniverse._id, 2000)).toHaveLength(1)
  })

  it('retries a failed status write without recording a game error', async () => {
    const { testUniverse, task } = await createTestTask()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = jest.fn()
    jest
      .spyOn(taskRepository, 'updatePendingTaskStatus')
      .mockRejectedValueOnce(new Error('database unavailable'))
    await processUniverse(testUniverse)
    const pending = await taskRepository.findTaskById(task._id)
    expect(pending!.status).toBe(PENDING_TASK_STATUS)
    expect(pending!.history).toHaveLength(1)
    expect(pending!.errorDetails).toBeNull()

    await processUniverse(testUniverse)
    const processed = await taskRepository.findTaskById(task._id)
    expect(processed!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processed!.history).toHaveLength(2)
  })

  it('stops processing the universe if the lock was taken by another engine cycle', async () => {
    const { testUniverse, task } = await createTestTask()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const handler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = handler
    // Take over outside the worker transaction, after selection and before the first write.
    const getPending = taskRepository.getPendingTasks
    jest.spyOn(taskRepository, 'getPendingTasks').mockImplementationOnce(async (id, second) => {
      const tasks = await getPending(id, second)
      await UniverseModel.updateOne({ _id: id }, { processingLockId: 'other-engine-cycle' })
      return tasks
    })

    await processUniverse(testUniverse)
    expect(handler).not.toHaveBeenCalled()
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PENDING_TASK_STATUS)

    // the lock of the other engine cycle is not released
    const universe = await universeRepository.findUniverseById(testUniverse._id.toString())
    expect(universe!.isProcessingInProgress).toBe(true)
    expect(universe!.processingLockId).toBe('other-engine-cycle')
    expect(universe!.lastProcessedTime).toBe(UNIVERSE_TEST_MOCK.lastProcessedTime)
  })
})

function createFakeTask(universeId: string) {
  const newFakeTask: ITask<NewPlayerTaskType> = {
    type: NEW_PLAYER_TASK_TYPE,
    universeId,
    data: {
      username: 'fake_test',
      email: 'fake_test@email.com',
      raceId: '000000000000000000000001'
    },

    status: PENDING_TASK_STATUS,
    isCancellable: false,

    executeTaskAt: null,
    processedAt: null,
    processingDuration: null,

    history: [
      {
        taskStatus: PENDING_TASK_STATUS,
        updatedAt: new Date().getTime()
      }
    ],

    errorDetails: null
  }

  return newFakeTask
}
