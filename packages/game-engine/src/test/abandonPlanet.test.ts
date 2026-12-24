import processTasks from '../application/engine/processTasks'
import gameEngine from '../application/engine/game-engine'
import { createTask } from '../application/tasks/taskFactory'
import { FleetTypes } from '../domain/types/IFleet'
import { ABANDON_PLANET_TASK_TYPE, FINISH_BUILD_UNITS_TASK_TYPE } from '../domain/types/ITask'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  FleetTestContext,
  getFleetTestContext
} from './helpers/fleetTestHelpers'
import {
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'

const tasks = getTaskModel()
const STOCK = 1_000
const ships = (amount: number) => ({ unitName: testRaceSpaceshipUnit.name, amount })
const troops = (amount: number) => ({ unitName: testRaceTroopUnit.name, amount })
const defenses = (amount: number) => ({ unitName: testRaceDefenseUnit.name, amount })
const probes = (amount: number) => ({ unitName: testRaceProbeUnit.name, amount })

// The player of the test context also owns the target, as a colony without production.
async function setup(units = [ships(4), troops(10), defenses(3)]) {
  const context = await getFleetTestContext()
  const { player, toPlanet, state } = context
  const playerId = String(player._id)
  const perk = { type: 'Race', sourceName: 'race', sourceId: 'race' }
  await Player.updateOne(
    { _id: playerId },
    {
      $addToSet: { 'planets.colonies': toPlanet._id },
      $push: { perks: { ...perk, bonus: { MAX_FLEETS_ALLOWED_BONUS: 9 } } }
    }
  )
  await Race.updateMany({}, { maxPlanetsAllowed: 5 })
  await Planet.updateMany({}, { $addToSet: { exploredBy: playerId }, resourceQuality: 0 })
  await Planet.updateOne(
    { _id: toPlanet._id },
    {
      ownerId: playerId,
      resources: STOCK,
      colonizedAt: 5,
      lastResourceProductionTime: state.lastProcessedTime
    }
  )
  if (units.length) {
    await addUnitsToPlanet(player, toPlanet, units)
  }
  const rival = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'rival', email: 'rival@example.org' },
    planets: { principal: player.planets.principal, colonies: [] }
  })
  await Planet.updateMany({}, { $addToSet: { exploredBy: String(rival._id) } })
  return { ...context, playerId, colony: toPlanet, rival, second: state.lastProcessedTime }
}
type Context = Awaited<ReturnType<typeof setup>>

const abandonOrder = (
  { playerId, colony }: Context,
  { planetId = String(colony._id), ownerId = playerId, executeTaskAt = 0 } = {}
) =>
  tasks.create(
    createTask({
      type: ABANDON_PLANET_TASK_TYPE,
      data: { playerId: ownerId, planetId },
      executeTaskAt
    })
  )

async function run(documents: unknown[], second: number) {
  await processTasks(documents as ITaskDocument[], { lastProcessedTime: second })
}

async function abandon(context: Context, changes = {}) {
  const order = await abandonOrder(context, { executeTaskAt: context.second, ...changes })
  await run([order], context.second)
  return (await tasks.findById(order._id))!
}

const readColony = ({ colony }: Context) => Planet.findById(colony._id).orFail()
const colonies = async (playerId: unknown) =>
  (await Player.findById(playerId).orFail()).planets.colonies.map(String)

async function amountsOnSurface({ colony }: Context, playerId: string) {
  const surface = await Surface.findOne({ player: playerId, planet: colony._id }).populate(
    'units.unit'
  )
  return Object.fromEntries((surface?.units ?? []).map(({ unit, amount }) => [unit.name, amount]))
}
async function amountsInOrbit({ colony }: Context, playerId: string) {
  const orbit = await Fleet.findOne({
    playerId,
    toPlanet: colony._id,
    isStationed: true,
    isFinished: false
  }).populate('units.unit')
  return Object.fromEntries((orbit?.units ?? []).map(({ unit, amount }) => [unit.name, amount]))
}

// A fleet that arrives in the given second.
async function addArrival(
  { fromPlanet, colony }: Context,
  player: FleetTestContext['player'],
  units: ReturnType<typeof ships>[],
  fleetType: FleetTypes,
  arriveAt: number,
  isReturning = false
) {
  const catalog = await addUnitsToPlanet(player, fromPlanet, units)
  await Surface.deleteOne({ _id: catalog._id })
  const fleet = new Fleet({
    playerId: String(player._id),
    units: catalog.units,
    fromPlanet,
    toPlanet: colony,
    startedAt: arriveAt - 1_000,
    arriveAt,
    duration: 1_000,
    fleetType,
    isReturning,
    resources: 0
  })
  const task = await tasks.create({
    type: 'FINISH_FLEET_UNITS_TASK',
    data: { fleetId: String(fleet._id) },
    executeTaskAt: arriveAt,
    status: 'PENDING',
    isCancellable: true,
    history: []
  })
  fleet.taskId = String(task._id)
  await fleet.save()
  return task
}

// A conquest of the rival, with enough troops to take an undefended planet.
async function addConquest({ rival, colony }: Context, endsAt: number) {
  await addUnitsToPlanet(rival, colony, [troops(5)])
  const expiry = await tasks.create({
    type: 'FINISH_CONQUEST_TASK',
    data: { planetId: String(colony._id) },
    executeTaskAt: endsAt,
    status: 'PENDING',
    isCancellable: false,
    parentTaskId: '0'.repeat(24),
    history: []
  })
  const conquest = {
    playerId: String(rival._id),
    startedAt: 0,
    endsAt,
    taskId: String(expiry._id)
  }
  await Planet.updateOne({ _id: colony._id }, { conquests: [conquest] })
  return expiry
}

afterEach(() => jest.restoreAllMocks())

it('releases the colony, its ships and its troops, and destroys its defenses', async () => {
  const context = await setup()
  const { playerId, colony } = context
  expect(await colonies(playerId)).toHaveLength(2)

  expect((await abandon(context)).status).toBe('PROCESSED')

  expect(await readColony(context)).toMatchObject({
    ownerId: null,
    colonizedAt: 0,
    resources: STOCK
  })
  expect(await colonies(playerId)).not.toContain(String(colony._id))
  expect(await colonies(playerId)).toHaveLength(1)
  expect(await amountsInOrbit(context, playerId)).toEqual({ [testRaceSpaceshipUnit.name]: 4 })
  expect(await amountsOnSurface(context, playerId)).toEqual({ [testRaceTroopUnit.name]: 10 })
})

it('works without units and does not create an empty orbit', async () => {
  const context = await setup([])
  expect((await abandon(context)).status).toBe('PROCESSED')
  expect((await readColony(context)).ownerId).toBeNull()
  expect(await Fleet.countDocuments({})).toBe(0)
})

it('leaves the fighters without a berth on the surface', async () => {
  const context = await setup([ships(3), troops(1)])
  await Unit.updateOne(
    { name: testRaceSpaceshipUnit.name },
    { subtype: 'STAR_FIGHTER', 'stats.starFighterCapacity': 0 }
  )
  await abandon(context)
  expect(await amountsInOrbit(context, context.playerId)).toEqual({})
  expect(await amountsOnSurface(context, context.playerId)).toEqual({
    [testRaceSpaceshipUnit.name]: 3,
    [testRaceTroopUnit.name]: 1
  })
})

it('keeps the units of the other players', async () => {
  const context = await setup()
  await addUnitsToPlanet(context.rival, context.colony, [troops(7), defenses(2)])
  await abandon(context)
  expect(await amountsOnSurface(context, String(context.rival._id))).toEqual({
    [testRaceTroopUnit.name]: 7,
    [testRaceDefenseUnit.name]: 2
  })
})

it('removes the bonus of the destroyed defenses', async () => {
  const context = await setup()
  const { playerId } = context
  const defense = await Unit.findOneAndUpdate(
    { name: testRaceDefenseUnit.name },
    { bonus: { RESOURCE_PRODUCTION_BONUS: 10 } },
    { new: true }
  ).orFail()
  const perk = {
    type: 'Unit',
    sourceName: defense.name,
    sourceId: String(defense._id),
    bonus: { RESOURCE_PRODUCTION_BONUS: 30 }
  }
  await Player.updateOne({ _id: playerId }, { $push: { perks: perk } })
  await abandon(context)
  const { perks } = await Player.findById(playerId).orFail()
  expect(perks.some(({ sourceId }) => sourceId === String(defense._id))).toBe(false)
  expect(await colonies(playerId)).toHaveLength(1)
})

it('produces until the last second and leaves the cost of the active builds', async () => {
  const context = await setup([])
  const { playerId, colony, second } = context
  const planetId = String(colony._id)
  const finish = await tasks.create(
    createTask({
      type: FINISH_BUILD_UNITS_TASK_TYPE,
      data: {
        playerId,
        planetId,
        build: { unitId: planetId, unitType: 'TROOP', amount: 1, duration: 1, resourceCost: 1e9 }
      },
      executeTaskAt: second + 100_000
    })
  )
  const activeBuild = {
    unitId: planetId,
    unitName: 'x',
    unitType: 'TROOP',
    amount: 1,
    energy: 0,
    taskId: String(finish._id),
    executeTaskAt: second + 100_000,
    resourceCost: 1e9
  }
  await Planet.updateOne(
    { _id: colony._id },
    {
      resourceQuality: 100,
      'unitBuild.troops': { activeBuild, queue: [{ unitName: 'x', amount: 1 }] }
    }
  )
  const at = second + 60_000
  await run([await abandonOrder(context, { executeTaskAt: at })], at)

  const planet = await readColony(context)
  expect(planet.resources).toBeGreaterThan(STOCK + 1e9)
  expect(planet.lastResourceProductionTime).toBe(at)
  expect(planet.unitBuild.troops.activeBuild).toBeUndefined()
  expect(planet.unitBuild.troops.queue).toHaveLength(0)
  expect((await tasks.findById(finish._id))!.status).toBe('CANCELLED')
})

describe.each(['PROCESSED', 'CANCELLED', 'ERROR'])(
  'an active build whose finish task is already %s',
  (status) => {
    async function setupClosedBuild() {
      const context = await setup([])
      const { colony, playerId } = context
      const planetId = String(colony._id)
      const build = { unitId: planetId, unitType: 'TROOP' as const, amount: 1, resourceCost: 1e9 }
      const finish = await tasks.create(
        createTask({
          type: FINISH_BUILD_UNITS_TASK_TYPE,
          data: { playerId, planetId, build: { ...build, duration: 1 } }
        })
      )
      await tasks.updateOne({ _id: finish._id }, { status })
      const activeBuild = {
        ...build,
        unitName: 'x',
        energy: 0,
        taskId: String(finish._id),
        executeTaskAt: 1
      }
      const queue = [{ unitName: 'x', amount: 1 }]
      await Planet.updateOne({ _id: colony._id }, { 'unitBuild.troops': { activeBuild, queue } })
      return { context, finish }
    }

    async function expectNoRefund(context: Context, finish: { _id: unknown }) {
      const planet = await readColony(context)
      expect(planet.resources).toBe(STOCK)
      expect(planet.unitBuild.troops.activeBuild).toBeUndefined()
      expect(planet.unitBuild.troops.queue).toHaveLength(0)
      expect((await tasks.findById(finish._id))!.status).toBe(status)
    }

    it('is removed without a refund when the planet is abandoned', async () => {
      const { context, finish } = await setupClosedBuild()
      expect((await abandon(context)).status).toBe('PROCESSED')
      expect((await readColony(context)).ownerId).toBeNull()
      await expectNoRefund(context, finish)
    })

    it('is removed without a refund when the planet is conquered', async () => {
      const { context, finish } = await setupClosedBuild()
      await run([await addConquest(context, context.second)], context.second)
      expect((await readColony(context)).ownerId).toBe(String(context.rival._id))
      await expectNoRefund(context, finish)
    })
  }
)

describe('rejected orders', () => {
  it('rejects the principal planet', async () => {
    const context = await setup()
    const { fromPlanet, playerId } = context
    await Planet.updateOne({ _id: fromPlanet._id }, { isPrincipal: true })
    const order = await abandon(context, { planetId: String(fromPlanet._id) })
    expect(order).toMatchObject({ status: 'ERROR', errorCode: 'PRINCIPAL_PLANET_ABANDONED' })
    expect((await Planet.findById(fromPlanet._id))!.ownerId).toBe(playerId)
  })

  it('rejects the planet of another player and a repeated order', async () => {
    const context = await setup()
    const foreign = await abandon(context, { ownerId: String(context.rival._id) })
    expect(foreign).toMatchObject({ status: 'ERROR', errorCode: 'INVALID_PLANET_OWNER' })
    expect((await readColony(context)).ownerId).toBe(context.playerId)

    await abandon(context)
    expect(await abandon(context)).toMatchObject({
      status: 'ERROR',
      errorCode: 'INVALID_PLANET_OWNER'
    })
    expect(await Fleet.countDocuments({ isFinished: false })).toBe(1)
  })
})

describe('other orders of the same second', () => {
  it('fights with its defenses first, even if the engine is late', async () => {
    const context = await setup([defenses(3)])
    const { second, rival } = context
    const arriveAt = second + 5_000
    const attack = await addArrival(context, rival, [ships(1)], 'ATTACK_FLEET_TYPE', arriveAt)
    // the API dates the order in the second in which it receives it
    const order = await abandonOrder(context, { executeTaskAt: arriveAt })
    await EngineState.updateOne({}, { lastProcessedTime: second })
    jest.spyOn(Date, 'now').mockReturnValue(arriveAt + 10_000)
    await gameEngine()

    expect((await tasks.findById(attack._id))!.status).toBe('PROCESSED')
    expect((await tasks.findById(order._id))!.status).toBe('PROCESSED')
    const [message] = await context.player.db
      .collection('messages')
      .find({ type: 'BATTLE_REPORT_MESSAGE' })
      .toArray()
    expect(message).toBeDefined()
    expect((await readColony(context)).lastBattleAt).toBe(arriveAt)
    expect((await readColony(context)).ownerId).toBeNull()
  })

  it('is rejected when a conquest takes the planet in that second', async () => {
    const context = await setup([])
    const { rival, colony, second } = context
    const expiry = await addConquest(context, second)
    const order = await abandonOrder(context, { executeTaskAt: second })
    await run([order, expiry], second)
    expect((await tasks.findById(order._id))!.errorCode).toBe('INVALID_PLANET_OWNER')
    expect((await readColony(context)).ownerId).toBe(String(rival._id))
    expect(await colonies(rival._id)).toContain(String(colony._id))
  })

  it('lets a fleet leave with the stock before', async () => {
    const context = await setup()
    const { fromPlanet, colony, state, second, player } = context
    const departure = await createStartFleetTestTask(
      { state, player, fromPlanet: colony, toPlanet: fromPlanet },
      [ships(1), troops(4)],
      'DEPLOY_FLEET_TYPE',
      50
    )
    const order = await abandonOrder(context, { executeTaskAt: second })
    await run([order, departure], second)
    expect((await tasks.findById(departure._id))!.status).toBe('PROCESSED')
    expect((await tasks.findById(order._id))!.status).toBe('PROCESSED')
    expect((await readColony(context)).resources).toBe(STOCK - 50)
    expect(await amountsInOrbit(context, context.playerId)).toEqual({
      [testRaceSpaceshipUnit.name]: 3
    })
    expect(await amountsOnSurface(context, context.playerId)).toEqual({
      [testRaceTroopUnit.name]: 6
    })
  })
})

describe('after abandoning', () => {
  it('keeps the active conquest against the neutral planet', async () => {
    const context = await setup([])
    const { rival, second } = context
    const endsAt = second + 1_000
    const expiry = await addConquest(context, endsAt)
    await abandon(context)
    expect((await readColony(context)).conquests).toHaveLength(1)

    await run([expiry], endsAt)
    expect((await readColony(context)).ownerId).toBe(String(rival._id))
  })

  it('leaves a returning fleet in orbit, together with the ships of the planet', async () => {
    const context = await setup()
    const { player, playerId, second } = context
    const arriveAt = second + 1_000
    const back = await addArrival(context, player, [ships(2)], 'ATTACK_FLEET_TYPE', arriveAt, true)
    await abandon(context)
    await run([back], arriveAt)
    expect(await amountsInOrbit(context, playerId)).toEqual({ [testRaceSpaceshipUnit.name]: 6 })
  })

  it('can be colonized again, and the units land', async () => {
    const context = await setup()
    const { player, playerId, second, colony } = context
    await abandon(context)
    const arriveAt = second + 1_000
    const units = [ships(1), troops(1)]
    const claim = await addArrival(context, player, units, 'COLONIZE_FLEET_TYPE', arriveAt)
    await run([claim], arriveAt)
    expect(await readColony(context)).toMatchObject({ ownerId: playerId, colonizedAt: arriveAt })
    expect(await colonies(playerId)).toContain(String(colony._id))
    expect(await amountsOnSurface(context, playerId)).toEqual({
      [testRaceSpaceshipUnit.name]: 5,
      [testRaceTroopUnit.name]: 11
    })
  })

  it('allows collecting the troops with the ships in orbit', async () => {
    const context = await setup([ships(4), troops(10), probes(1)])
    const { fromPlanet, colony, state, second, player } = context
    await abandon(context)
    const departure = await createStartFleetTestTask(
      { state, player, fromPlanet: colony, toPlanet: fromPlanet },
      [ships(4), troops(10)],
      'DEPLOY_FLEET_TYPE'
    )
    await run([departure], second)
    expect((await tasks.findById(departure._id))!.errorCode).toBeNull()
    expect(await amountsOnSurface(context, context.playerId)).toEqual({})
  })
})

it('rolls everything back after a failure and abandons once on retry', async () => {
  const context = await setup()
  const order = await abandonOrder(context, { executeTaskAt: context.second })
  const save = Surface.prototype.save
  jest.spyOn(Surface.prototype, 'save').mockImplementation(async function (
    this: InstanceType<typeof Surface>,
    ...options
  ) {
    // the second save destroys the defenses, after the planet was released
    if (this.units.length === 1) {
      throw new Error('database unavailable')
    }
    return save.apply(this, options)
  })
  await expect(run([order], context.second)).rejects.toThrow('database unavailable')
  jest.restoreAllMocks()

  expect((await tasks.findById(order._id))!.status).toBe('PENDING')
  expect((await readColony(context)).ownerId).toBe(context.playerId)
  expect(await colonies(context.playerId)).toHaveLength(2)
  expect(await Fleet.countDocuments({})).toBe(0)

  await run([order], context.second)
  expect((await tasks.findById(order._id))!.status).toBe('PROCESSED')
  expect(await amountsInOrbit(context, context.playerId)).toEqual({
    [testRaceSpaceshipUnit.name]: 4
  })
})
