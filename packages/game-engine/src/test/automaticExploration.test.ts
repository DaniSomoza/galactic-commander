import { Types } from 'mongoose'

import gameEngine from '../application/engine/game-engine'
import processTasks from '../application/engine/processTasks'
import { createTask } from '../application/tasks/taskFactory'
import FLEET_ERRORS from '../domain/errors/fleetErrors'
import { validateTask } from '../domain/tasks/taskValidation'
import { IPlanetCoordinates } from '../domain/types/IPlanet'
import {
  CONTINUE_EXPLORATION_TASK_TYPE,
  RECALL_FLEET_TASK_TYPE,
  STOP_EXPLORATION_TASK_TYPE
} from '../domain/types/ITask'
import { FleetTypes } from '../domain/types/IFleet'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import Fleet, { IFleetDocument } from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet, { IPlanetDocument } from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext
} from './helpers/fleetTestHelpers'
import { testRaceProbeUnit } from './mocks/unitMocks'

const tasks = getTaskModel()
const probe = { unitName: testRaceProbeUnit.name, amount: 1 }

type Target = Partial<IPlanetCoordinates> & { isExplored?: boolean; isSpecial?: boolean }

// A map with the origin (1:1:1:1) and the given planets, by default unexplored.
async function setup(targets: Target[], { probes = 1, slots = 10 } = {}) {
  const context = await getFleetTestContext()
  const { player, fromPlanet } = context
  const playerId = String(player._id)
  const template = (await Planet.findById(fromPlanet._id).lean())!
  await Planet.deleteMany({ _id: { $ne: fromPlanet._id } })
  await Planet.updateOne(
    { _id: fromPlanet._id },
    { coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 }, exploredBy: [playerId] }
  )
  const planets: IPlanetDocument[] = []
  for (const { isExplored = false, isSpecial = false, ...coordinates } of targets) {
    planets.push(
      await Planet.create({
        ...template,
        _id: undefined,
        ownerId: null,
        isPrincipal: false,
        isSpecial,
        exploredBy: isExplored ? [playerId] : [],
        coordinates: { galaxy: 1, sector: 1, system: 1, planet: 2, ...coordinates }
      })
    )
  }
  // extra slots, as given by a research
  await Player.updateOne(
    { _id: playerId },
    {
      $push: {
        perks: {
          bonus: { MAX_FLEETS_ALLOWED_BONUS: slots },
          sourceId: playerId,
          sourceName: 'slots',
          type: 'Research'
        }
      }
    }
  )
  await addUnitsToPlanet(player, fromPlanet, [{ ...probe, amount: probes }])

  async function send(planetIndex: number, isAutomatic = true) {
    const task = await createStartFleetTestTask({ ...context, toPlanet: planets[planetIndex] }, [
      probe
    ])
    await tasks.updateOne({ _id: task._id }, { $set: { 'data.isAutomatic': isAutomatic } })
    const order = (await tasks.findById(task._id))!
    await run([order], context.state.lastProcessedTime)
    return (await tasks.findById(task._id))!
  }
  return { ...context, playerId, planets, send }
}

async function run(due: ITaskDocument[], second: number) {
  await processTasks(due, { lastProcessedTime: second })
}

const flights = () => Fleet.find({ isFinished: false, isStationed: false }).sort({ arriveAt: 1 })
const flight = () => Fleet.findOne({ isFinished: false, isStationed: false }).orFail()
const target = async () => String((await flight()).toPlanet)
const errors = () => Message.find({ type: 'FLEET_ERROR_MESSAGE' }).lean()

// Processes the next arrival, with everything that happens in its second.
async function land(extra: ITaskDocument[] = []) {
  const [next] = await flights()
  const due = await tasks.find({ status: 'PENDING', executeTaskAt: next.arriveAt })
  await run([...due, ...extra], next.arriveAt)
  return next.arriveAt
}

// Processes the arrivals of every automatic exploration in the same second.
async function landTogether(second: number) {
  const due = await Fleet.find({ isFinished: false, isAutomatic: true })
  expect(due).toHaveLength(2)
  await Fleet.updateMany({ _id: { $in: due.map(({ _id }) => _id) } }, { arriveAt: second })
  await tasks.updateMany(
    { 'data.fleetId': { $in: due.map(({ _id }) => String(_id)) } },
    { executeTaskAt: second }
  )
  await run(await tasks.find({ status: 'PENDING', executeTaskAt: second }), second)
}

async function order(
  type: typeof STOP_EXPLORATION_TASK_TYPE | typeof RECALL_FLEET_TASK_TYPE,
  fleet: IFleetDocument,
  { playerId = fleet.playerId, second = fleet.startedAt } = {}
) {
  const task = await tasks.create({
    ...createTask({
      type,
      data: { playerId, fleetId: String(fleet._id), finishTaskId: fleet.taskId! }
    }),
    createdAt: new Date(second)
  })
  await run([task as ITaskDocument], second)
  return (await tasks.findById(task._id))!
}

it('explores the next planets by coordinates, skips the explored ones and ends with a message', async () => {
  const { planets, playerId, send } = await setup([
    { planet: 10 },
    { planet: 2 },
    { planet: 5 },
    { planet: 6, isExplored: true },
    { sector: 2, planet: 1, isSpecial: true },
    { galaxy: 2, planet: 1 }
  ])
  await send(2)

  for (const index of [2, 0, 4, 5]) {
    expect(await target()).toBe(String(planets[index]._id))
    await land()
    expect((await flight()).isReturning).toBe(true)
    const landedAt = await land()
    if (index !== 5) {
      // it leaves in the second in which it returns
      expect(await flight()).toMatchObject({
        startedAt: landedAt,
        isReturning: false,
        isAutomatic: true
      })
    }
  }

  expect(await flights()).toHaveLength(0)
  // one report per trip, all unread
  const reports = await Message.find({ type: 'EXPLORATION_REPORT_MESSAGE' }).lean()
  expect(reports).toHaveLength(4)
  expect(reports.every(({ isRead }) => !isRead)).toBe(true)
  const [message, ...others] = await errors()
  expect(others).toEqual([])
  expect(message).toMatchObject({
    playerId,
    data: {
      errorDetails: FLEET_ERRORS.NO_PLANETS_TO_EXPLORE,
      isAutomatic: true,
      toPlanetCoordinates: { galaxy: 2, sector: 1, system: 1, planet: 1 }
    }
  })
  // it does not go back for the planets before the first one
  expect((await Planet.findById(planets[1]._id))!.exploredBy).toEqual([])
  expect((await Surface.findOne({ player: playerId }))!.units[0].amount).toBe(1)
})

it('does not continue a normal exploration', async () => {
  const { send } = await setup([{ planet: 2 }, { planet: 3 }])
  await send(0, false)
  await land()
  await land()
  expect(await flights()).toHaveLength(0)
  expect(await errors()).toEqual([])
})

it('sends probes that return in the same second to different planets', async () => {
  const { planets, playerId, send } = await setup(
    [{ planet: 2 }, { planet: 3 }, { planet: 4 }, { planet: 5 }, { planet: 6 }],
    { probes: 3 }
  )
  await send(0)
  await send(1)
  // a normal exploration is already on its way to the next planet
  await send(2, false)
  // the third probe is not automatic and stays in flight
  await landTogether(50_000_000)
  await landTogether(50_001_000)
  const targets = await Fleet.distinct('toPlanet', { playerId, isFinished: false })
  expect(targets.map(String).sort()).toEqual(
    [planets[2], planets[3], planets[4]].map(({ _id }) => String(_id)).sort()
  )
})

describe('when the probe cannot leave again', () => {
  async function returning(options?: Parameters<typeof setup>[1]) {
    const context = await setup([{ planet: 2 }, { planet: 3 }, { planet: 4 }], options)
    await context.send(0)
    await land()
    return context
  }

  async function expectStopped(errorDetails: string) {
    const [message, ...others] = await errors()
    expect(others).toEqual([])
    expect(message.data).toMatchObject({
      errorDetails,
      isAutomatic: true,
      toPlanetCoordinates: { planet: 3 }
    })
    expect(await Fleet.countDocuments({ isAutomatic: true, isFinished: false })).toBe(0)
  }

  it('stops with a message if the origin was lost, and the probe stays in orbit', async () => {
    const { fromPlanet } = await returning()
    await Planet.updateOne({ _id: fromPlanet._id }, { ownerId: null })
    await land()
    await expectStopped(FLEET_ERRORS.INVALID_FROM_PLANET)
    expect(await flights()).toHaveLength(0)
    expect(await Fleet.findOne({ isStationed: true, isFinished: false })).toMatchObject({
      toPlanet: fromPlanet._id,
      isAutomatic: false
    })
  })

  it('stops with a message if the first trip is rejected', async () => {
    const context = await setup([{ planet: 2 }, { planet: 3 }], { probes: 1, slots: 0 })
    await context.send(0)
    await context.send(1)
    expect((await errors())[0].data).toMatchObject({ isAutomatic: true })
    // the one that was flying continues
    expect(await flights()).toHaveLength(1)
  })
})

describe('when the player orders a departure for the second of the return', () => {
  type Order = { fleetType?: FleetTypes; isAutomatic?: boolean; fromPlanet?: IPlanetDocument }

  afterEach(() => jest.restoreAllMocks())

  // The probe comes back from planet 2. Planets 3 and 4 are unexplored.
  async function returnWithOrder(
    options: Parameters<typeof setup>[1],
    toPlanetIndex: number,
    { fleetType = 'EXPLORE_FLEET_TYPE', isAutomatic, fromPlanet }: Order = {}
  ) {
    const context = await setup([{ planet: 2 }, { planet: 3 }, { planet: 4 }], options)
    await context.send(0)
    await land()

    // Every ID of this second comes from the same clock, and the one of the player sorts last.
    // The API and the engine are different processes, so this can happen in production.
    const now = Date.now()
    jest.spyOn(Date, 'now').mockReturnValue(now)
    const timestamp = Math.floor(now / 1000).toString(16)
    const _id = new Types.ObjectId(timestamp + 'f'.repeat(16))

    const { arriveAt } = await flight()
    const toPlanet = context.planets[toPlanetIndex]
    const template = await createStartFleetTestTask(
      { ...context, toPlanet, fromPlanet: fromPlanet ?? context.fromPlanet },
      [probe],
      fleetType,
      0,
      arriveAt
    )
    await tasks.deleteOne({ _id: template._id })
    const { data, ...task } = template.toObject()
    await tasks.create({ ...task, _id, data: isAutomatic ? { ...data, isAutomatic } : data })

    await land()
    return { ...context, playerOrder: (await tasks.findById(_id))! }
  }

  async function targetsInFlight() {
    const targets = await Fleet.find({ isFinished: false, isStationed: false }).lean()
    return targets.map(({ toPlanet }) => String(toPlanet)).sort()
  }

  it('sends the automatic probe to a different planet', async () => {
    const { planets, playerOrder } = await returnWithOrder({ probes: 2 }, 1)
    expect(playerOrder.status).toBe('PROCESSED')
    expect(await targetsInFlight()).toEqual([String(planets[1]._id), String(planets[2]._id)].sort())
    expect(await Fleet.findOne({ toPlanet: planets[2]._id })).toMatchObject({ isAutomatic: true })
    expect(await errors()).toEqual([])
  })

  it('does not skip the planet of an order that was rejected', async () => {
    const notOwned = (await getFleetTestContext()).toPlanet
    const { planets, playerOrder } = await returnWithOrder({ probes: 2 }, 1, {
      fromPlanet: notOwned
    })
    expect(playerOrder.errorCode).toBe('INVALID_FROM_PLANET')
    expect(await targetsInFlight()).toEqual([String(planets[1]._id)])
  })

  describe.each([
    ['slot', { probes: 2, slots: 0 }, FLEET_ERRORS.NO_FLEET_SLOTS_AVAILABLE],
    ['probe', { probes: 1 }, FLEET_ERRORS.INVALID_UNITS_IN_THE_PLANET]
  ])('and only one %s is left', (_, options, errorDetails) => {
    it.each<[string, number, Order]>([
      ['a normal exploration', 1, {}],
      ['the first trip of another automatic exploration', 1, { isAutomatic: true }],
      ['another mission', 0, { fleetType: 'DEPLOY_FLEET_TYPE' }]
    ])('%s goes first', async (_name, toPlanetIndex, playerOrderOptions) => {
      const { planets, playerOrder } = await returnWithOrder(
        options,
        toPlanetIndex,
        playerOrderOptions
      )
      expect(playerOrder.status).toBe('PROCESSED')
      expect(await targetsInFlight()).toEqual([String(planets[toPlanetIndex]._id)])
      const messages = await errors()
      expect(messages).toHaveLength(1)
      expect(messages[0].data).toMatchObject({ errorDetails, isAutomatic: true })
    })
  })
})

describe('when two probes return in the same second and one planet is left', () => {
  async function returningTogether() {
    const context = await setup(
      [{ planet: 2 }, { planet: 3 }, { planet: 4 }, { planet: 5, isExplored: true }],
      { probes: 2 }
    )
    await context.send(0)
    await context.send(1)
    await landTogether(50_000_000)
    return context
  }

  it('one leaves and the other ends', async () => {
    const { planets } = await returningTogether()
    await landTogether(50_001_000)
    expect(await flights()).toHaveLength(1)
    expect(await target()).toBe(String(planets[2]._id))
    const messages = await errors()
    expect(messages).toHaveLength(1)
    expect(messages[0].data).toMatchObject({ errorDetails: FLEET_ERRORS.NO_PLANETS_TO_EXPLORE })
  })

  it('a probe that cannot leave does not take the planet from the other', async () => {
    const { planets } = await returningTogether()
    // the first one to be processed returns to a colony that the player has lost
    const [first] = await Fleet.find({ isFinished: false }).sort({ taskId: 1 })
    const lostColony = planets[3]
    await Fleet.updateOne({ _id: first._id }, { toPlanet: lostColony._id })

    await landTogether(50_001_000)

    expect(await flights()).toHaveLength(1)
    expect(await target()).toBe(String(planets[2]._id))
    expect(await Fleet.findOne({ isStationed: true, isFinished: false })).toMatchObject({
      toPlanet: lostColony._id
    })
    const messages = await errors()
    expect(messages).toHaveLength(1)
    expect(messages[0].data).toMatchObject({ errorDetails: FLEET_ERRORS.INVALID_FROM_PLANET })
  })
})

describe('recovery', () => {
  afterEach(() => jest.restoreAllMocks())

  const pendingContinuations = () =>
    tasks.find({ type: CONTINUE_EXPLORATION_TASK_TYPE, status: 'PENDING' })

  it('continues exactly once after a failure between the return and the next departure', async () => {
    const { playerId, planets, send } = await setup([{ planet: 2 }, { planet: 3 }])
    const probesAtHome = async () =>
      (await Surface.findOne({ player: playerId }))!.units[0]?.amount ?? 0
    await send(0)
    await land()
    const { arriveAt } = await flight()

    // the engine stops when the continuation starts: the return is already committed
    const failure = new Error('interrupted')
    jest.spyOn(planetRepository, 'findNextUnexploredPlanet').mockRejectedValueOnce(failure)
    await expect(land()).rejects.toThrow(failure)
    expect(await flights()).toHaveLength(0)
    expect(await probesAtHome()).toBe(1)
    const [continuation, ...others] = await pendingContinuations()
    expect(others).toEqual([])
    expect(continuation.executeTaskAt).toBe(arriveAt)

    // it stops again with the departure half written, and everything is rolled back
    jest.spyOn(Fleet.prototype, 'save').mockRejectedValueOnce(failure)
    await expect(run([continuation], arriveAt)).rejects.toThrow(failure)
    expect(await flights()).toHaveLength(0)
    expect(await probesAtHome()).toBe(1)
    expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(1)

    // the second run of the same task does nothing
    await run([continuation], arriveAt)
    await run([continuation], arriveAt)
    expect(await flights()).toHaveLength(1)
    expect(await target()).toBe(String(planets[1]._id))
    expect((await flight()).arriveAt).toBeGreaterThan(arriveAt)
    expect(await probesAtHome()).toBe(0)
    expect(await pendingContinuations()).toEqual([])
    expect(await errors()).toEqual([])
    expect(await Message.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(1)
  })
})

describe('turning it off', () => {
  it.each([
    ['on the way out', 0],
    ['on the way back', 1]
  ])('%s, the probe completes the trip and does not leave again', async (_, landings) => {
    const { send, playerId } = await setup([{ planet: 2 }, { planet: 3 }])
    await send(0)
    for (let i = 0; i < landings; i++) {
      await land()
    }
    const before = await flight()
    expect((await order(STOP_EXPLORATION_TASK_TYPE, before)).status).toBe('PROCESSED')
    expect(await flight()).toMatchObject({ arriveAt: before.arriveAt, isAutomatic: false })

    for (let i = landings; i < 2; i++) {
      await land()
    }
    expect(await flights()).toHaveLength(0)
    expect(await errors()).toEqual([])
    expect(await Message.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(1)
    expect((await Surface.findOne({ player: playerId }))!.units[0].amount).toBe(1)
  })

  it('is in time in the second in which the probe returns', async () => {
    const { send } = await setup([{ planet: 2 }, { planet: 3 }])
    await send(0)
    await land()
    const fleet = await flight()
    const stop = await tasks.create(
      createTask({
        type: STOP_EXPLORATION_TASK_TYPE,
        data: { playerId: fleet.playerId, fleetId: String(fleet._id), finishTaskId: fleet.taskId! }
      })
    )
    await land([stop as ITaskDocument])
    expect((await tasks.findById(stop._id))!.status).toBe('PROCESSED')
    expect(await flights()).toHaveLength(0)
  })

  it('rejects foreign, repeated and late orders, and normal explorations', async () => {
    const { send } = await setup([{ planet: 2 }, { planet: 3 }], { probes: 2 })
    await send(0)
    const outbound = await flight()
    const rejection = { status: 'ERROR', errorCode: 'EXPLORATION_NOT_AUTOMATIC' }
    const foreign = { playerId: 'a'.repeat(24) }
    expect(await order(STOP_EXPLORATION_TASK_TYPE, outbound, foreign)).toMatchObject(rejection)
    expect((await flight()).isAutomatic).toBe(true)

    await land()
    // the player still saw the way out
    expect(await order(STOP_EXPLORATION_TASK_TYPE, outbound)).toMatchObject(rejection)
    const back = await flight()
    expect((await order(STOP_EXPLORATION_TASK_TYPE, back)).status).toBe('PROCESSED')
    expect(await order(STOP_EXPLORATION_TASK_TYPE, back)).toMatchObject(rejection)
  })

  it('also happens when the fleet is recalled', async () => {
    const { planets, send } = await setup([{ planet: 2 }, { planet: 3 }])
    await send(0)
    expect((await order(RECALL_FLEET_TASK_TYPE, await flight())).status).toBe('PROCESSED')
    expect(await flight()).toMatchObject({ isReturning: true, isAutomatic: false })
    await land()
    expect(await flights()).toHaveLength(0)
    expect(await errors()).toEqual([])
    expect((await Planet.findById(planets[0]._id))!.exploredBy).toEqual([])
  })
})

it('processes the pending trips in order after the engine was stopped', async () => {
  const { send, planets, state, playerId } = await setup([{ planet: 2 }, { planet: 3 }])
  await send(0)
  await EngineState.updateOne({}, { lastProcessedTime: state.lastProcessedTime })
  await gameEngine()
  expect(await flights()).toHaveLength(0)
  for (const { _id } of planets) {
    expect((await Planet.findById(_id))!.exploredBy).toEqual([playerId])
  }
  expect(await Message.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(2)
  expect(await errors()).toHaveLength(1)
})

it('is only valid in explorations', async () => {
  const context = await getFleetTestContext()
  const task = (await createStartFleetTestTask(context, [probe])).toObject()
  const withType = (fleetType: string) =>
    validateTask({ ...task, data: { ...task.data, fleetType, isAutomatic: true } } as never)
  expect(withType('EXPLORE_FLEET_TYPE')).toBeUndefined()
  expect(withType('ATTACK_FLEET_TYPE')?.code).toBe('INVALID_TASK')
})
