import gameEngine from '../application/engine/game-engine'
import { PROCESSING_LOCK_DURATION } from '../application/engine/processTasks'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import getSecond from '../domain/shared/getSecond'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import engineRepository from '../infrastructure/mongodb/repositories/engineRepository'
import ENGINE_MOCK from './mocks/engineMock'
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

  it('creates one clock on concurrent startup and preserves an active lease', async () => {
    await EngineState.deleteMany({})
    const before = getSecond(Date.now())
    await Promise.all([engineRepository.initialize(), engineRepository.initialize()])
    expect(await EngineState.countDocuments()).toBe(1)
    const state = await engineRepository.getState()
    expect(state.lastProcessedTime).toBeGreaterThanOrEqual(before)
    expect(state.lastProcessedTime).toBeLessThanOrEqual(getSecond(Date.now()))

    await engineRepository.acquireProcessingLock('worker', Date.now(), PROCESSING_LOCK_DURATION)
    await engineRepository.initialize()
    expect((await engineRepository.getState()).processingLockId).toBe('worker')
  })

  it('advances the clock and resumes pending work from the checkpoint on restart', async () => {
    const now = getSecond(Date.now())
    await gameEngine()
    const checkpoint = (await engineRepository.getState()).lastProcessedTime
    expect(checkpoint).toBeGreaterThanOrEqual(now)

    const task = await getTaskModel<NewPlayerTaskType>().create(createFakeTask())
    jest.spyOn(Date, 'now').mockReturnValue(checkpoint + 60_000)
    await engineRepository.initialize()
    expect((await engineRepository.getState()).lastProcessedTime).toBe(checkpoint)
    await gameEngine()
    expect((await taskRepository.findTaskById(task._id))?.processedAt).toBe(checkpoint)
    expect((await engineRepository.getState()).lastProcessedTime).toBe(checkpoint + 60_000)
  })

  it('process a valid task', async () => {
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const fakeTask = createFakeTask()

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(fakeTask)

    const timestamp = new Date().getTime()
    const currentSecond = getSecond(timestamp)

    const tasks = await taskRepository.getPendingTasks(currentSecond)

    const testTask = tasks[0]

    expect(testTask.status).toBe(PENDING_TASK_STATUS)
    expect(testTask.isCancellable).toBe(false)
    expect(testTask.processingDuration).toBeNull()
    expect(testTask.processedAt).toBeNull()
    expect(fakeTaskHandler).not.toHaveBeenCalled()

    await gameEngine()

    const tasksProcessed = await taskRepository.findTaskById(testTask._id)

    expect(fakeTaskHandler).toHaveBeenCalled()
    expect(tasksProcessed!.status).toBe(PROCESSED_TASK_STATUS)
    expect(tasksProcessed!.isCancellable).toBe(false)
    expect(tasksProcessed!.processingDuration).toBeGreaterThanOrEqual(0)
    expect(tasksProcessed!.processedAt).toBe(ENGINE_MOCK.lastProcessedTime)
    expect(tasksProcessed!.errorDetails).toBeNull()
  })

  it('process an invalid task', async () => {
    const fakeTaskHandler = jest.fn().mockImplementation(() => {
      throw new GameEngineError('INVALID_RACE')
    })

    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const fakeTask = createFakeTask()

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(fakeTask)

    const timestamp = new Date().getTime()
    const currentSecond = getSecond(timestamp)

    const tasks = await taskRepository.getPendingTasks(currentSecond)

    const testTask = tasks[0]

    expect(testTask.status).toBe(PENDING_TASK_STATUS)
    expect(testTask.isCancellable).toBe(false)
    expect(testTask.processingDuration).toBeNull()
    expect(testTask.processedAt).toBeNull()

    await gameEngine()

    const tasksProcessed = await taskRepository.findTaskById(testTask._id)

    expect(tasksProcessed!.status).toBe(ERROR_TASK_STATUS)
    expect(tasksProcessed!.isCancellable).toBe(false)
    expect(tasksProcessed!.processingDuration).toBeGreaterThanOrEqual(0)
    expect(tasksProcessed!.processedAt).toBe(ENGINE_MOCK.lastProcessedTime)
    expect(tasksProcessed!.errorDetails).toBe('invalid race')
  })
})

describe('engine processing lock', () => {
  afterEach(() => {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = originalHandler
    jest.restoreAllMocks()
  })

  async function createTestTask() {
    const taskModel = getTaskModel<NewPlayerTaskType>()
    const task = await taskModel.create(createFakeTask())
    return task
  }

  it('skips work while another cycle holds the lock', async () => {
    const task = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    const now = new Date().getTime()
    await engineRepository.acquireProcessingLock(
      'other-engine-cycle',
      now,
      PROCESSING_LOCK_DURATION
    )

    await gameEngine()

    expect(fakeTaskHandler).not.toHaveBeenCalled()
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PENDING_TASK_STATUS)

    // the lock of the other cycle is not released
    const lockedState = await engineRepository.getState()
    expect(lockedState!.processingLockId).toBe('other-engine-cycle')
  })

  it('recovers an expired lock', async () => {
    const task = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    // the engine crashed while it was processing tasks
    const expiredLockTime = new Date().getTime() - PROCESSING_LOCK_DURATION - 1
    await engineRepository.acquireProcessingLock(
      'crashed-engine-cycle',
      expiredLockTime,
      PROCESSING_LOCK_DURATION
    )

    await gameEngine()

    expect(fakeTaskHandler).toHaveBeenCalledTimes(1)
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PROCESSED_TASK_STATUS)

    const processedState = await engineRepository.getState()
    expect(processedState!.processingLockId).toBeNull()
    expect(processedState!.processingLockExpiresAt).toBeNull()
  })

  it('processes the tasks only once when two engine cycles run at the same time', async () => {
    const task = await createTestTask()
    const fakeTaskHandler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = fakeTaskHandler

    await Promise.all([gameEngine(), gameEngine()])

    expect(fakeTaskHandler).toHaveBeenCalledTimes(1)

    const processedTask = await taskRepository.findTaskById(task._id)
    expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processedTask!.history).toHaveLength(2)
  })

  it('releases the lock without updating the last processed time if the processing fails', async () => {
    const task = await createTestTask()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = jest.fn()
    jest.spyOn(console, 'error').mockImplementation(() => {})

    // a database error while processing tasks
    jest
      .spyOn(engineRepository, 'renewProcessingLock')
      .mockRejectedValueOnce(new Error('test database error'))

    await expect(gameEngine()).resolves.toBeUndefined()

    const state = await engineRepository.getState()
    expect(state.processingLockId).toBeNull()
    expect(state.lastProcessedTime).toBe(ENGINE_MOCK.lastProcessedTime)

    // the task was processed before the error (its transaction was committed)
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PROCESSED_TASK_STATUS)
  })

  it('runs a newly scheduled overdue task before later work in the same cycle', async () => {
    const task = await createTestTask()
    const model = getTaskModel<NewPlayerTaskType>()
    const scheduled = (executeTaskAt: number) =>
      model.create({
        ...createFakeTask(),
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

    await gameEngine()
    expect(seconds).toEqual([1000, 2000, 3000])
    expect(await model.countDocuments({ status: PROCESSED_TASK_STATUS })).toBe(3)
  })

  it('includes tasks due exactly now and excludes future tasks', async () => {
    const task = await createTestTask()
    task.executeTaskAt = 2000
    await task.save()
    expect(await taskRepository.getPendingTasks(1000)).toHaveLength(0)
    expect(await taskRepository.getPendingTasks(2000)).toHaveLength(1)
  })

  it('retries a failed status write without recording a game error', async () => {
    const task = await createTestTask()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = jest.fn()
    jest
      .spyOn(taskRepository, 'updatePendingTaskStatus')
      .mockRejectedValueOnce(new Error('database unavailable'))
    await gameEngine()
    const pending = await taskRepository.findTaskById(task._id)
    expect(pending!.status).toBe(PENDING_TASK_STATUS)
    expect(pending!.history).toHaveLength(1)
    expect(pending!.errorDetails).toBeNull()

    await gameEngine()
    const processed = await taskRepository.findTaskById(task._id)
    expect(processed!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processed!.history).toHaveLength(2)
  })

  it('stops processing tasks if the lock was taken by another engine cycle', async () => {
    const task = await createTestTask()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const handler = jest.fn()
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE].handler = handler
    // Take over outside the worker transaction, after selection and before the first write.
    const getPending = taskRepository.getPendingTasks
    jest.spyOn(taskRepository, 'getPendingTasks').mockImplementationOnce(async (second) => {
      const tasks = await getPending(second)
      await EngineState.updateOne({ _id: 'engine' }, { processingLockId: 'other-engine-cycle' })
      return tasks
    })

    await gameEngine()
    expect(handler).not.toHaveBeenCalled()
    expect((await taskRepository.findTaskById(task._id))!.status).toBe(PENDING_TASK_STATUS)

    // the lock of the other engine cycle is not released
    const state = await engineRepository.getState()
    expect(state.processingLockId).toBe('other-engine-cycle')
    expect(state.lastProcessedTime).toBe(ENGINE_MOCK.lastProcessedTime)
  })
})

function createFakeTask() {
  const newFakeTask: ITask<NewPlayerTaskType> = {
    type: NEW_PLAYER_TASK_TYPE,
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
