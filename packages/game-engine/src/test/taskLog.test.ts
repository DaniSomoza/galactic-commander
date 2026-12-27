import { Types } from 'mongoose'

import { createTask } from '../application/tasks/taskFactory'
import { IPlanetDocument } from '../infrastructure/mongodb/models/PlanetModel'
import { FleetTypes, IFleetUnits } from '../domain/types/IFleet'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import {
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'

const tasks = getTaskModel()

it('keeps a copy of both legs of a flight and lists them for its player', async () => {
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet, state } = context
  const playerId = String(player._id)
  await PlanetModel.updateOne({ _id: toPlanet._id }, { exploredBy: [] })
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [probe])
  const start = await createStartFleetTestTask(context, [probe])
  await processTestTasks([start], state)

  const arrival = await tasks.findOne({ parentTaskId: String(start._id) }).orFail()
  const flight = {
    fromPlanetId: String(fromPlanet._id),
    toPlanetId: String(toPlanet._id),
    fleetType: 'EXPLORE_FLEET_TYPE',
    units: [probe],
    resources: 0,
    isReturning: false
  }
  expect(arrival).toMatchObject({ playerId, flight })
  // the payload that the engine validates does not change
  expect(arrival.data).toEqual({ fleetId: expect.any(String) })

  await processTestTasks([arrival], state)
  expect((await tasks.findById(arrival._id).orFail()).result!.outcome).toBe('EXPLORED')
  const back = await tasks.findOne({ parentTaskId: String(arrival._id) }).orFail()
  expect(back).toMatchObject({
    playerId,
    flight: {
      fromPlanetId: flight.toPlanetId,
      toPlanetId: flight.fromPlanetId,
      units: [probe],
      isReturning: true
    }
  })
  // landing empties the fleet, but not the log
  await processTestTasks([back], state)
  expect((await tasks.findById(back._id).orFail()).result).toEqual({ outcome: 'RETURNED' })
  expect((await FleetModel.findOne({ taskId: String(back._id) }))?.units ?? []).toHaveLength(0)
  const log = await taskRepository.findPlayerTasks(
    playerId,
    { statuses: ['PROCESSED'] },
    { skip: 0, limit: 10 }
  )
  expect(log.total).toBe(3)
  expect(log.tasks.map(({ _id }) => String(_id))).toEqual(
    [back, arrival, start].map(({ _id }) => String(_id))
  )
  expect(log.tasks[0].flight!.units).toEqual([probe])
  const range = { skip: 0, limit: 10 }
  const filter = { statuses: ['PROCESSED' as const], types: ['START_FLEET_UNITS_TASK' as const] }
  expect((await taskRepository.findPlayerTasks(playerId, filter, range)).total).toBe(1)
})

const fighters = (amount: number) => ({ unitName: testRaceProbeUnit.name, amount })
const ships = (amount: number) => ({ unitName: testRaceSpaceshipUnit.name, amount })
const troops = (amount: number) => ({ unitName: testRaceTroopUnit.name, amount })
const defenses = (amount: number) => ({ unitName: testRaceDefenseUnit.name, amount })
type Units = ReturnType<typeof ships>[]

const amountOf = (units: Units | undefined, name: string) =>
  units?.find(({ unitName }) => unitName === name)?.amount ?? 0

async function setup(units: Units = []) {
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet } = context
  await PlanetModel.updateMany({}, { $addToSet: { exploredBy: String(player._id) } })
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 10_000 })
  const rival = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'rival', email: 'rival@example.org' }
  })
  await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId: String(rival._id) })
  // slow, so it does not travel as a probe
  await UnitModel.updateOne({ name: testRaceProbeUnit.name }, { subtype: 'STAR_FIGHTER' })
  await addUnitsToPlanet(player, fromPlanet, units)
  return { ...context, rival }
}
type Context = Awaited<ReturnType<typeof setup>>

const read = (task: { _id: unknown }) => tasks.findById(task._id).orFail()

async function depart(
  context: Context,
  units: Units,
  { fleetType = 'DEPLOY_FLEET_TYPE' as FleetTypes, resources = 0, executeTaskAt = 0 } = {}
) {
  const order = await createStartFleetTestTask(
    context,
    units,
    fleetType,
    resources,
    executeTaskAt || undefined
  )
  await processTestTasks([order], context.state)
  return read(order)
}
const arrivalOf = (order: { _id: unknown }) =>
  tasks.findOne({ parentTaskId: String(order._id) }).orFail()

async function rivalAttack(
  { rival, toPlanet }: Context,
  units: IFleetUnits[],
  target: IPlanetDocument,
  arriveAt: number
) {
  const fleetId = new Types.ObjectId()
  const task = await tasks.create(
    createTask({
      type: 'FINISH_FLEET_UNITS_TASK',
      data: { fleetId: String(fleetId) },
      playerId: String(rival._id),
      executeTaskAt: arriveAt
    })
  )
  await FleetModel.create({
    _id: fleetId,
    playerId: String(rival._id),
    units,
    // an attack can start in its own target, from the orbit
    fromPlanet: toPlanet,
    toPlanet: target,
    startedAt: arriveAt - 1000,
    arriveAt,
    duration: 1000,
    fleetType: 'ATTACK_FLEET_TYPE',
    resources: 0,
    taskId: String(task._id)
  })
  return task
}

describe('the fate of a fleet in a battle', () => {
  const weak = { 'stats.health': 1, 'stats.shield': 0 }
  // a single shot destroys one unit
  const fragile = {
    'stats.health': testRaceDefenseUnit.stats.attack,
    'stats.shield': 0,
    'stats.attack': 1e6
  }
  const strong = { 'stats.health': 1e7, 'stats.shield': 0 }

  // Every unit that departed is lost, on the surface or still in the fleet.
  async function fight(units: Units, enemies: Units, stats: [Units[number], object][]) {
    const context = await setup(units)
    for (const [{ unitName }, changes] of stats) {
      await UnitModel.updateOne({ name: unitName }, changes)
    }
    await addUnitsToPlanet(context.rival, context.toPlanet, enemies)
    const arrival = await arrivalOf(await depart(context, units))
    // a deployment does not start a battle: a harmless ship of the owner does it
    const decoy = await UnitModel.create({
      ...testRaceSpaceshipUnit,
      name: 'DECOY',
      stats: { ...testRaceSpaceshipUnit.stats, attack: 0, health: 1, shield: 0 }
    })
    const at = arrival.executeTaskAt!
    const attack = await rivalAttack(context, [{ unit: decoy, amount: 1 }], context.toPlanet, at)
    await processTestTasks([arrival, attack], context.state)
    const { status, result } = await read(arrival)
    expect(status).toBe('PROCESSED')

    const playerId = String(context.player._id)
    const place = { player: playerId, planet: context.toPlanet._id }
    const surface = await PlayerUnitsModel.findOne(place).populate('units.unit')
    const orbit = await FleetModel.findOne({ playerId, isStationed: true }).populate('units.unit')
    const toAmounts = (stored?: { unit: { name: string }; amount: number }[]) =>
      (stored ?? []).map(({ unit, amount }) => ({ unitName: unit.name, amount }))
    expect(result!.landed).toEqual(toAmounts(surface?.units))
    for (const { unitName, amount } of units) {
      const total =
        amountOf(result!.losses, unitName) +
        amountOf(result!.landed, unitName) +
        amountOf(toAmounts(orbit?.units), unitName)
      expect([unitName, total]).toEqual([unitName, amount])
    }
    return result!
  }

  it('lands all the fighters that survive without a hangar', async () => {
    const result = await fight(
      [fighters(20)],
      [defenses(1)],
      [
        [fighters(1), { ...strong, 'stats.attack': 1e6 }],
        [defenses(1), weak]
      ]
    )
    expect(result).toMatchObject({ battle: 'WON', fate: 'LANDED', losses: [] })
    expect(result.landed).toEqual([fighters(20)])
    expect(result.outcome).toBeUndefined()
  })

  it('lands the fighters that survive when others die', async () => {
    const result = await fight(
      [fighters(20)],
      [defenses(5)],
      [
        [fighters(1), fragile],
        [defenses(1), weak]
      ]
    )
    expect(result).toMatchObject({ battle: 'WON', fate: 'LANDED' })
    expect(result.losses).not.toHaveLength(0)
    expect(result.landed).not.toHaveLength(0)
  })

  it('lands the troops that survive their transport', async () => {
    const result = await fight(
      [ships(1), troops(10)],
      [defenses(1), troops(1)],
      [
        [ships(1), weak],
        // a troop needs two shots, so the result does not depend on the seed of the battle
        [troops(1), { 'stats.health': testRaceTroopUnit.stats.attack * 2, 'stats.shield': 0 }]
      ]
    )
    expect(result.fate).toBe('LANDED')
    expect(amountOf(result.losses, testRaceSpaceshipUnit.name)).toBe(1)
    expect(amountOf(result.losses, testRaceTroopUnit.name)).toBeGreaterThan(0)
    expect(amountOf(result.landed, testRaceTroopUnit.name)).toBeGreaterThan(0)
  })

  it('is destroyed only without survivors', async () => {
    const result = await fight([ships(2)], [defenses(40)], [[ships(1), weak]])
    expect(result).toMatchObject({ battle: 'LOST', fate: 'DESTROYED', landed: [] })
    expect(result.losses).toEqual([ships(2)])
    expect(result.outcome).toBeUndefined()
  })

  it('keeps its ships in orbit and lands the troops without a seat', async () => {
    const result = await fight(
      [ships(10), troops(100)],
      [defenses(3)],
      [
        [ships(1), fragile],
        [troops(1), strong],
        [defenses(1), weak]
      ]
    )
    expect(result).toMatchObject({ battle: 'WON', outcome: 'STATIONED' })
    expect(result.fate).toBeUndefined()
    const lost = amountOf(result.losses, testRaceSpaceshipUnit.name)
    expect(lost).toBeGreaterThan(0)
    expect(result.losses).toEqual([ships(lost)])
    expect(result.landed).toEqual([troops(lost * testRaceSpaceshipUnit.stats.troopsCapacity)])
  })
})

describe('the log of a departure', () => {
  it('keeps what left, also when the fleet changes later', async () => {
    const context = await setup([ships(2), troops(5)])
    const order = await depart(context, [ships(2), troops(5)], { resources: 900 })
    const departed = { units: [ships(2), troops(5)], resources: 900 }
    expect(order.result).toEqual({ departed })
    const arrival = await arrivalOf(order)
    expect(arrival.data).toEqual({ fleetId: expect.any(String) })
    await FleetModel.updateMany({}, { units: [], resources: 0 })
    expect((await read(order)).result).toEqual({ departed })
  })

  it('keeps the survivors and the cargo of an order after a battle', async () => {
    const context = await setup([ships(10)])
    const { player, rival, fromPlanet, toPlanet, state } = context
    const second = state.lastProcessedTime + 60_000
    await UnitModel.updateOne(
      { name: testRaceSpaceshipUnit.name },
      { 'stats.health': 1, 'stats.shield': 0, 'stats.attack': 1e6 }
    )
    // the rival attacks with other ships, so they die without looting
    const enemy = await addUnitsToPlanet(rival, toPlanet, [fighters(4)])
    await UnitModel.updateOne(
      { name: testRaceProbeUnit.name },
      { 'stats.health': 1, 'stats.shield': 0 }
    )
    const attack = await rivalAttack(context, enemy.units, fromPlanet, second)
    const order = await createStartFleetTestTask(
      context,
      [ships(10)],
      'DEPLOY_FLEET_TYPE',
      10_000,
      second
    )
    await processTestTasks([attack, order], state)

    const { status, data, result } = await read(order)
    expect(status).toBe('PROCESSED')
    const { departed } = result!
    const left = amountOf(departed!.units, testRaceSpaceshipUnit.name)
    expect(left).toBeGreaterThan(0)
    expect(left).toBeLessThan(10)
    expect(departed!.resources).toBe(left * testRaceSpaceshipUnit.stats.cargo)
    const fleet = await FleetModel.findOne({ playerId: String(player._id) }).orFail()
    expect(fleet).toMatchObject({ units: [{ amount: left }], resources: departed!.resources })
    // the order does not change
    expect(data).toMatchObject({ units: [{ amount: 10 }], resources: 10_000 })
    expect((await arrivalOf(order)).flight).toMatchObject(departed!)
  })

  it('keeps the real cargo of an orbit that leaves whole, divided or without its bonus', async () => {
    const context = await setup([ships(6)])
    const { player, toPlanet, fromPlanet } = context
    const reverse = { ...context, fromPlanet: toPlanet, toPlanet: fromPlanet }
    const perks = (bonus: object) =>
      PlayerModel.updateOne(
        { _id: player._id },
        { perks: [{ type: 'Race', sourceName: 'test', sourceId: 'test', bonus }] }
      )
    const deploy = async (resources: number) => {
      const order = await depart(context, [ships(2)], { resources })
      await processTestTasks([await arrivalOf(order)], context.state)
    }
    await perks({ MAX_FLEETS_ALLOWED_BONUS: 9 })
    await deploy(1600)
    const part = await depart(reverse, [ships(1)], { resources: 700 })
    expect(part.result).toEqual({ departed: { units: [ships(1)], resources: 700 } })
    const rest = await depart(reverse, [ships(1)])
    expect(rest.data).toMatchObject({ resources: 0 })
    expect(rest.result).toEqual({ departed: { units: [ships(1)], resources: 900 } })

    await perks({ MAX_FLEETS_ALLOWED_BONUS: 9, FLEET_CARGO_BONUS: 10 })
    await deploy(2200)
    await perks({ MAX_FLEETS_ALLOWED_BONUS: 9 })
    const limited = await depart(reverse, [ships(2)], { resources: 2200 })
    expect(limited.result).toEqual({ departed: { units: [ships(2)], resources: 2000 } })
  })

  it('has no result after a rejection or a rollback', async () => {
    const context = await setup([ships(1)])
    const rejected = await depart(context, [ships(5)], { resources: 100 })
    expect(rejected).toMatchObject({ status: 'ERROR', data: { units: [{ amount: 5 }] } })
    expect(rejected.result).toBeUndefined()

    const order = await createStartFleetTestTask(context, [ships(1)], 'DEPLOY_FLEET_TYPE')
    const failure = new Error('database')
    const spy = jest.spyOn(taskRepository, 'updatePendingTaskStatus').mockRejectedValueOnce(failure)
    await expect(processTestTasks([order], context.state)).rejects.toThrow(failure)
    spy.mockRestore()
    const pending = await read(order)
    expect(pending.status).toBe('PENDING')
    expect(pending.result).toBeUndefined()
    expect(await FleetModel.countDocuments()).toBe(0)

    await processTestTasks([pending], context.state)
    expect((await read(order)).result).toEqual({
      departed: { units: [ships(1)], resources: 0 }
    })
  })
})
