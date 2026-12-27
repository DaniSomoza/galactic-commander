import { Types } from 'mongoose'
import { createTask } from '../application/tasks/taskFactory'
import { CONQUEST_DURATION } from '../domain/conquest/conquestDuration'
import { AllianceCommand } from '../domain/types/IAlliance'
import { FleetTypes } from '../domain/types/IFleet'
import { ConquestMessageData, FleetErrorMessageData } from '../domain/types/IMessage'
import { TaskType } from '../domain/types/ITask'
import Alliance from '../infrastructure/mongodb/models/AllianceModel'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player, { IPlayerDocument } from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  FleetTestContext,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import {
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'

const ships = (amount = 1) => ({ unitName: testRaceSpaceshipUnit.name, amount })
const troops = (amount = 1) => ({ unitName: testRaceTroopUnit.name, amount })
const probes = (amount = 1) => ({ unitName: testRaceProbeUnit.name, amount })
const defenses = (amount = 1) => ({ unitName: testRaceDefenseUnit.name, amount })
const Task = getTaskModel()

async function createPlayer({ player }: FleetTestContext, username: string) {
  const created = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username, email: username + '@example.org' },
    planets: { principal: player.planets.principal, colonies: [] }
  })
  await Planet.updateMany({}, { $addToSet: { exploredBy: String(created._id) } })
  return created
}

// The conqueror attacks from its home. The target belongs to another player.
async function setup({ neutral = false } = {}) {
  const ctx = await getFleetTestContext()
  const { player: conqueror, fromPlanet, toPlanet: target } = ctx
  const more = { MAX_FLEETS_ALLOWED_BONUS: 9 }
  const perk = { type: 'Race', sourceName: 'race', sourceId: 'race', bonus: more }
  await Player.updateOne({ _id: conqueror._id }, { $push: { perks: perk } })
  await Planet.updateMany({}, { $addToSet: { exploredBy: String(conqueror._id) } })
  await Race.updateMany({}, { maxPlanetsAllowed: 5 })
  const owner = await createPlayer(ctx, 'owner')
  await Planet.updateOne(
    { _id: target._id },
    { ownerId: neutral ? null : String(owner._id), resources: 1000 }
  )
  if (!neutral) {
    await Player.updateOne({ _id: owner._id }, { 'planets.colonies': [target._id] })
  }
  await addUnitsToPlanet(conqueror, fromPlanet, [ships(20), troops(100), probes(1)])
  return { ...ctx, conqueror, owner, target }
}
type Context = Awaited<ReturnType<typeof setup>>

async function send(
  ctx: Context,
  units: { unitName: string; amount: number }[],
  fleetType: FleetTypes = 'CONQUEST_FLEET_TYPE',
  executeTaskAt?: number
) {
  const task = await createStartFleetTestTask(ctx, units, fleetType, 0, executeTaskAt)
  await processTestTasks([task], ctx.state)
  expect((await Task.findById(task._id))?.errorCode).toBeNull()
}

const pending = (type: TaskType) => Task.find({ status: 'PENDING', type }).sort({ _id: 1 })
const arrive = async (ctx: Context) =>
  processTestTasks(await pending('FINISH_FLEET_UNITS_TASK'), ctx.state)
const expire = async (ctx: Context) =>
  processTestTasks(await pending('FINISH_CONQUEST_TASK'), ctx.state)
// The last second of the countdown, together with everything that arrives in it.
async function expireWithArrivals(ctx: Context) {
  const expiries = await pending('FINISH_CONQUEST_TASK')
  await processTestTasks([...expiries, ...(await pending('FINISH_FLEET_UNITS_TASK'))], ctx.state)
}
const protectShips = () => Unit.updateMany({ type: 'SPACESHIP' }, { 'stats.health': 1e6 })
const readTarget = ({ target }: Context) => Planet.findById(target._id).orFail()

async function conquer(ctx: Context, units = [ships(), troops(10)]) {
  await send(ctx, units)
  await arrive(ctx)
}

// A fleet of any player that arrives together with the flights already in progress.
async function addArrival(
  ctx: Context,
  player: IPlayerDocument,
  units: { unitName: string; amount: number }[],
  fleetType: FleetTypes = 'CONQUEST_FLEET_TYPE',
  arriveAt?: number
) {
  const flight = await Fleet.findOne({ isFinished: false, isStationed: false }).lean()
  const at = arriveAt ?? flight!.arriveAt
  const catalog = await addUnitsToPlanet(player, ctx.fromPlanet, units)
  await Surface.deleteOne({ _id: catalog._id })
  const _id = new Types.ObjectId()
  const [task] = await Task.create([
    {
      type: 'FINISH_FLEET_UNITS_TASK',
      data: { fleetId: String(_id) },
      executeTaskAt: at,
      status: 'PENDING',
      isCancellable: true,
      history: []
    }
  ])
  await Fleet.create({
    _id,
    playerId: String(player._id),
    units: catalog.units,
    fromPlanet: ctx.fromPlanet,
    toPlanet: ctx.target,
    startedAt: at - 1000,
    arriveAt: at,
    duration: 1000,
    fleetType,
    resources: 0,
    taskId: String(task._id)
  })
  return task
}

async function news(playerId: unknown) {
  const messages = await Message.find({
    playerId: String(playerId),
    type: 'CONQUEST_MESSAGE'
  }).sort({ _id: 1 })
  return messages.map(({ data }) => {
    const { status, reason } = data as ConquestMessageData
    return reason ? status + ' ' + reason : status
  })
}
async function rejections(playerId: unknown) {
  const messages = await Message.find({ playerId: String(playerId), type: 'FLEET_ERROR_MESSAGE' })
  return messages.map(({ data }) => (data as FleetErrorMessageData).errorDetails)
}
const battles = async () =>
  (await Message.distinct('data.reportId', { type: 'BATTLE_REPORT_MESSAGE' })).length
const ally = (...players: IPlayerDocument[]) =>
  Alliance.create({
    name: 'allies' + players[0]._id,
    founder: String(players[0]._id),
    members: players.map(({ _id }) => String(_id))
  })

const FIRST_ID = '0'.repeat(24)
const LAST_ID = 'f'.repeat(24)

// Another planet where the conqueror has a conquest that ends together with the one of the target.
async function addConquest(
  { conqueror, target }: Context,
  { _id = FIRST_ID, ownerId = null as string | null, parentTaskId = FIRST_ID } = {}
) {
  const [conquest] = (await Planet.findById(target._id).orFail()).conquests
  const planet = await Planet.create({
    ...target.toObject(),
    _id,
    ownerId,
    coordinates: { galaxy: 1, sector: 1, system: 1, planet: 12 }
  })
  const expiry = await Task.create({
    type: 'FINISH_CONQUEST_TASK',
    data: { planetId: String(planet._id) },
    executeTaskAt: conquest.endsAt,
    status: 'PENDING',
    isCancellable: false,
    parentTaskId,
    history: []
  })
  const { playerId, startedAt, endsAt } = conquest
  const copy = { playerId, startedAt, endsAt, taskId: String(expiry._id) }
  await Planet.updateOne({ _id: planet._id }, { conquests: [copy] })
  await addUnitsToPlanet(conqueror, planet, [troops(3)])
  return planet
}

afterEach(() => Alliance.deleteMany({}))

describe('starting a conquest', () => {
  it('deploys without a battle and starts a countdown of 24 hours', async () => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(5), defenses()])
    await conquer(ctx)

    const { conquests, ownerId } = await readTarget(ctx)
    const [task] = await pending('FINISH_CONQUEST_TASK')
    expect(ownerId).toBe(String(ctx.owner._id))
    expect(conquests).toHaveLength(1)
    expect(conquests[0]).toMatchObject({
      playerId: String(ctx.conqueror._id),
      endsAt: conquests[0].startedAt + CONQUEST_DURATION,
      taskId: String(task._id)
    })
    expect(task.executeTaskAt).toBe(conquests[0].endsAt)
    expect(await Fleet.findOne({ isStationed: true })).toMatchObject({
      playerId: String(ctx.conqueror._id),
      isFinished: false
    })
    expect(await battles()).toBe(0)
    const landing = await Task.findOne({ type: 'FINISH_FLEET_UNITS_TASK' })
    expect(landing?.result).toEqual({ outcome: 'CONQUEST_STARTED' })
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED'])
    expect(await news(ctx.owner._id)).toEqual(['STARTED'])
  })

  it('is possible on a neutral planet and without a free planet slot', async () => {
    const ctx = await setup({ neutral: true })
    await Race.updateMany({}, { maxPlanetsAllowed: 1 })
    await conquer(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
  })

  it('rejects a principal planet at departure', async () => {
    const ctx = await setup()
    await Planet.updateOne({ _id: ctx.target._id }, { isPrincipal: true })
    const task = await createStartFleetTestTask(ctx, [ships(), troops()], 'CONQUEST_FLEET_TYPE')
    await processTestTasks([task], ctx.state)
    expect((await Task.findById(task._id))?.errorCode).toBe('PRINCIPAL_PLANET')
    expect(await Fleet.countDocuments()).toBe(0)
  })

  it('does not reveal whether an unexplored planet is principal', async () => {
    const ctx = await setup()
    const results = []
    for (const isPrincipal of [true, false]) {
      await Planet.updateOne({ _id: ctx.target._id }, { isPrincipal, exploredBy: [] })
      const { _id } = await createStartFleetTestTask(ctx, [ships()], 'CONQUEST_FLEET_TYPE')
      await processTestTasks([(await Task.findById(_id))!], ctx.state)
      const { errorCode, errorDetails, status } = (await Task.findById(_id))!
      results.push({ errorCode, errorDetails, status })
    }
    expect(results[0]).toEqual(results[1])
    expect(results[0].errorCode).toBe('UNEXPLORED_DESTINATION')
    expect(await rejections(ctx.conqueror._id)).toEqual(Array(2).fill('unexplored destination'))
  })

  it.each([true, false])('starts only with ships, neutral planet: %s', async (neutral) => {
    const ctx = await setup({ neutral })
    if (!neutral) {
      await addUnitsToPlanet(ctx.owner, ctx.target, [troops(5), defenses()])
    }
    await conquer(ctx, [ships()])
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
    expect(await battles()).toBe(0)
  })

  it('stays as a deployment on the planet of an ally', async () => {
    const ctx = await setup()
    await ally(ctx.conqueror, ctx.owner)
    await conquer(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    expect(await Fleet.countDocuments({ isStationed: true })).toBe(1)
    expect(await rejections(ctx.conqueror._id)).toEqual(['planet already controlled by your side'])
  })

  it('stays as a deployment on an own planet', async () => {
    const ctx = await setup()
    await send(ctx, [ships(), troops()])
    await Planet.updateOne({ _id: ctx.target._id }, { ownerId: String(ctx.conqueror._id) })
    await arrive(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    const surface = await Surface.findOne({ player: ctx.conqueror._id, planet: ctx.target._id })
    expect(surface?.units.map(({ amount }) => amount)).toEqual([1, 1])
  })

  it('does not restart the countdown of the same side', async () => {
    const ctx = await setup()
    await conquer(ctx)
    const [first] = (await readTarget(ctx)).conquests
    await conquer(ctx)
    const { conquests } = await readTarget(ctx)
    expect(conquests).toHaveLength(1)
    expect(conquests[0].taskId).toBe(first.taskId)
    expect(await rejections(ctx.conqueror._id)).toEqual([
      'your side is already conquering this planet'
    ])
  })

  it('selects one beneficiary per alliance and a conquest for each rival side', async () => {
    const ctx = await setup()
    const partner = await createPlayer(ctx, 'partner')
    const rival = await createPlayer(ctx, 'rival')
    await ally(ctx.conqueror, partner)
    await send(ctx, [ships(), troops()])
    await addArrival(ctx, partner, [ships(), troops()])
    await addArrival(ctx, rival, [ships(), troops()])
    await addArrival(ctx, rival, [ships(), troops()])
    const flights = await pending('FINISH_FLEET_UNITS_TASK')
    await processTestTasks(flights.reverse(), ctx.state)

    const { conquests } = await readTarget(ctx)
    expect(conquests.map(({ playerId }) => playerId)).toEqual(
      [ctx.conqueror, rival].map(({ _id }) => String(_id))
    )
    expect(await Fleet.countDocuments({ isStationed: true, isFinished: false })).toBe(3)
    expect(await rejections(partner._id)).toHaveLength(1)
    // Another fleet of the rival did start the conquest.
    expect(await rejections(rival._id)).toEqual([])
    expect(await battles()).toBe(0)
  })

  // Only the probe of the conqueror can die in this battle.
  it.each([
    ['nobody else is there', null, false],
    ['an ally has units there', 'garrison', true],
    ['an ally deploys in that second', 'DEPLOY_FLEET_TYPE', true],
    ['an ally attacks in that second and goes home', 'ATTACK_FLEET_TYPE', false]
  ] as const)(
    'checks the side if a battle destroys the fleet and %s',
    async (_name, help, starts) => {
      const ctx = await setup()
      const raider = await createPlayer(ctx, 'raider')
      const partner = await createPlayer(ctx, 'partner')
      await ally(ctx.conqueror, partner)
      await Unit.updateMany({ name: { $ne: testRaceProbeUnit.name } }, { 'stats.health': 1e6 })
      await send(ctx, [probes()])
      await addArrival(ctx, raider, [ships(9)], 'ATTACK_FLEET_TYPE')
      if (help === 'garrison') {
        await addUnitsToPlanet(partner, ctx.target, [troops(5)])
      } else if (help) {
        await addArrival(ctx, partner, [ships()], help)
      }
      await arrive(ctx)
      expect(await battles()).toBe(1)
      expect(
        await Fleet.exists({ playerId: String(ctx.conqueror._id), isFinished: false })
      ).toBeNull()
      const beneficiaries = (await readTarget(ctx)).conquests.map(({ playerId }) => playerId)
      expect(beneficiaries).toEqual(starts ? [String(ctx.conqueror._id)] : [])
      expect(await pending('FINISH_CONQUEST_TASK')).toHaveLength(starts ? 1 : 0)
      expect(await rejections(ctx.conqueror._id)).toEqual(
        starts ? [] : ['your side has no units left on the planet']
      )
    }
  )

  it('starts if the fleet loses its troops in a battle but keeps a ship', async () => {
    const ctx = await setup()
    const raider = await createPlayer(ctx, 'raider')
    await protectShips()
    await send(ctx, [ships(), troops()])
    await addArrival(ctx, raider, [ships(9), troops(90)], 'ATTACK_FLEET_TYPE')
    await arrive(ctx)
    const orbit = await Fleet.findOne({ isStationed: true }).populate('units.unit').orFail()
    expect(orbit.units.map(({ unit }) => unit.type)).toEqual(['SPACESHIP'])
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
  })

  it('belongs to the first task of the side, even if only the fleet of an ally survives', async () => {
    const ctx = await setup()
    const raider = await createPlayer(ctx, 'raider')
    const partner = await createPlayer(ctx, 'partner')
    await ally(ctx.conqueror, partner)
    await Unit.updateMany({ name: { $ne: testRaceProbeUnit.name } }, { 'stats.health': 1e6 })
    await send(ctx, [probes()])
    await addArrival(ctx, partner, [ships(), troops()])
    await addArrival(ctx, raider, [ships(9)], 'ATTACK_FLEET_TYPE')
    await arrive(ctx)
    const { conquests } = await readTarget(ctx)
    expect(conquests).toMatchObject([{ playerId: String(ctx.conqueror._id) }])
    // the log tells both things: the mission succeeded without its fleet
    const landing = await Task.findOne({
      playerId: String(ctx.conqueror._id),
      flight: { $ne: null }
    })
    expect(landing?.result).toMatchObject({
      battle: 'DRAW',
      outcome: 'CONQUEST_STARTED',
      fate: 'DESTROYED',
      losses: [probes()],
      landed: []
    })
  })

  it('starts after winning a battle of the same second', async () => {
    const ctx = await setup()
    const raider = await createPlayer(ctx, 'raider')
    await send(ctx, [ships(9), troops(90)])
    await addArrival(ctx, raider, [ships(), troops()], 'ATTACK_FLEET_TYPE')
    await arrive(ctx)
    expect(await battles()).toBe(1)
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
  })
})

describe('during the countdown', () => {
  // Orders sent from the units already on the target.
  const onTarget = (ctx: Context, toPlanet = ctx.target): Context => ({
    ...ctx,
    fromPlanet: ctx.target,
    toPlanet
  })

  it('is cancelled when the last unit of the side leaves', async () => {
    const ctx = await setup()
    await conquer(ctx)
    const [{ taskId }] = (await readTarget(ctx)).conquests
    await send(onTarget(ctx, ctx.fromPlanet), [ships(), troops(10)], 'DEPLOY_FLEET_TYPE')

    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    expect((await Task.findById(taskId))?.status).toBe('CANCELLED')
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED NO_FORCES'])
    // The owner does not learn the reason.
    expect(await news(ctx.owner._id)).toEqual(['STARTED', 'FAILED'])
  })

  it('continues without troops, and with only the units of an ally', async () => {
    const ctx = await setup()
    const partner = await createPlayer(ctx, 'partner')
    await ally(ctx.conqueror, partner)
    await conquer(ctx, [ships(2), troops(10)])
    await send(onTarget(ctx, ctx.fromPlanet), [ships(), troops(10)], 'DEPLOY_FLEET_TYPE')
    expect((await readTarget(ctx)).conquests).toHaveLength(1)

    await addUnitsToPlanet(partner, ctx.target, [troops(3)])
    await send(onTarget(ctx, ctx.fromPlanet), [ships()], 'DEPLOY_FLEET_TYPE')
    expect((await readTarget(ctx)).conquests).toHaveLength(1)

    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
  })

  it('is cancelled when a battle destroys the side, and only for that side', async () => {
    const ctx = await setup()
    const rival = await createPlayer(ctx, 'rival')
    await send(ctx, [ships(), troops()])
    await addArrival(ctx, rival, [ships(5), troops(50)])
    await arrive(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(2)

    const raider = await createPlayer(ctx, 'raider')
    await ally(raider, rival)
    const now = ctx.state.lastProcessedTime + 5000
    await addArrival(ctx, raider, [ships(9), troops(90)], 'ATTACK_FLEET_TYPE', now)
    await arrive(ctx)
    expect((await readTarget(ctx)).conquests).toMatchObject([{ playerId: String(rival._id) }])
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED NO_FORCES'])
    expect(await Task.countDocuments({ status: 'CANCELLED' })).toBe(1)
  })

  it('is cancelled when an ally colonizes the neutral planet', async () => {
    const ctx = await setup({ neutral: true })
    const partner = await createPlayer(ctx, 'partner')
    await ally(ctx.conqueror, partner)
    await conquer(ctx)
    const now = ctx.state.lastProcessedTime + 5000
    await addArrival(ctx, partner, [ships(), troops()], 'COLONIZE_FLEET_TYPE', now)
    await arrive(ctx)
    expect(await readTarget(ctx)).toMatchObject({ ownerId: String(partner._id), conquests: [] })
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED FRIENDLY_OWNER'])
  })

  it('can start again from the planet with a new countdown, without touching the old task', async () => {
    const ctx = await setup()
    await conquer(ctx)
    const [first] = (await readTarget(ctx)).conquests
    await send(onTarget(ctx, ctx.fromPlanet), [ships(), troops(10)], 'DEPLOY_FLEET_TYPE')
    await arrive(ctx)
    await conquer(ctx)
    const [second] = (await readTarget(ctx)).conquests
    expect(second.taskId).not.toBe(first.taskId)
    await Task.updateOne({ _id: first.taskId }, { status: 'PENDING' })
    await processTestTasks([(await Task.findById(first.taskId))!], ctx.state)
    expect((await Task.findById(first.taskId))?.errorCode).toBe('INVALID_CONQUEST')
    expect((await readTarget(ctx)).conquests).toMatchObject([{ taskId: second.taskId }])
  })

  it('starts from units already deployed on the planet', async () => {
    const ctx = await setup()
    await send(ctx, [ships()], 'DEPLOY_FLEET_TYPE')
    await arrive(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    await send(onTarget(ctx), [ships()])
    await arrive(ctx)
    const [conquest] = (await readTarget(ctx)).conquests
    expect(conquest.endsAt).toBe(ctx.state.lastProcessedTime + CONQUEST_DURATION)
    expect(await Fleet.countDocuments({ isStationed: true, isFinished: false })).toBe(1)
  })

  it('survives a local attack of its last fleet, even if an ally leaves meanwhile', async () => {
    const ctx = await setup()
    const partner = await createPlayer(ctx, 'partner')
    await ally(ctx.conqueror, partner)
    await send(ctx, [ships(), troops(10)])
    await addArrival(ctx, partner, [ships()], 'DEPLOY_FLEET_TYPE')
    await arrive(ctx)
    const attack = onTarget(ctx)
    const leave = { ...onTarget(ctx, ctx.fromPlanet), player: partner }
    await processTestTasks(
      [
        await createStartFleetTestTask(attack, [ships(), troops(10)], 'ATTACK_FLEET_TYPE'),
        await createStartFleetTestTask(leave, [ships()], 'DEPLOY_FLEET_TYPE')
      ],
      ctx.state
    )
    expect(await Fleet.countDocuments({ isFinished: false, isStationed: false })).toBe(2)
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
    await arrive(ctx)
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
  })
})

describe('the end of the countdown', () => {
  it('transfers the planet, its stock and its production', async () => {
    const ctx = await setup()
    const { conqueror, owner, target } = ctx
    await addUnitsToPlanet(owner, target, [troops(1)])
    await conquer(ctx, [ships(3), troops(30)])
    const oldBuild = await Task.create({
      type: 'FINISH_BUILD_UNITS_TASK',
      data: {},
      executeTaskAt: 1,
      status: 'PENDING',
      isCancellable: true,
      history: []
    })
    const build = {
      unitId: 'x',
      unitName: 'x',
      unitType: 'TROOP',
      amount: 1,
      energy: 0,
      duration: 1,
      taskId: String(oldBuild._id),
      executeTaskAt: 1,
      resourceCost: 1e9
    }
    await Planet.updateOne(
      { _id: target._id },
      {
        'unitBuild.troops.activeBuild': build,
        'unitBuild.troops.queue': [{ unitName: 'x', amount: 1 }]
      }
    )
    const before = await readTarget(ctx)
    await expire(ctx)

    const planet = await readTarget(ctx)
    const second = ctx.state.lastProcessedTime
    expect(planet).toMatchObject({
      ownerId: String(conqueror._id),
      colonizedAt: second,
      lastResourceProductionTime: second,
      conquests: []
    })
    // Produced for the previous owner up to the last second.
    // The active build returns its cost once. Queued units were not paid.
    const produced = planet.resources - before.resources - 1e9
    expect(produced).toBeGreaterThan(0)
    expect(produced).toBeLessThan(1e9)
    expect((await Task.findById(oldBuild._id))?.status).toBe('CANCELLED')
    expect(planet.unitBuild.troops.activeBuild).toBeUndefined()
    expect(planet.unitBuild.troops.queue).toHaveLength(0)
    const colonies = async (id: unknown) =>
      (await Player.findById(id).orFail()).planets.colonies.map(String)
    expect(await colonies(conqueror._id)).toContain(String(target._id))
    expect(await colonies(owner._id)).not.toContain(String(target._id))
    // The new owner lands.
    expect(await Fleet.countDocuments({ isStationed: true, isFinished: false })).toBe(0)
    const surface = await Surface.findOne({ player: conqueror._id, planet: target._id })
    expect(surface?.units.find(({ amount }) => amount === 3)).toBeDefined()
    expect(await battles()).toBe(1)
    expect(await news(conqueror._id)).toEqual(['STARTED', 'SUCCEEDED'])
    expect(await news(owner._id)).toEqual(['STARTED', 'SUCCEEDED'])
    expect(await Task.countDocuments({ type: 'FINISH_CONQUEST_TASK', status: 'PROCESSED' })).toBe(1)
  })

  it('takes a neutral planet without defenders', async () => {
    const ctx = await setup({ neutral: true })
    await conquer(ctx)
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
  })

  it.each([
    ['troops', [troops(100)], 'NO_FORCES|NO_TROOPS'],
    ['defenses', [defenses(1)], 'DEFENDED']
  ])('fails while the %s of the owner survive', async (_name, garrison, reason) => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, garrison)
    await conquer(ctx, [ships(), troops(1)])
    // Orbital defenses out of reach: a conqueror that cannot hurt them never wins.
    await Planet.updateOne({ _id: ctx.target._id }, { resources: 0 })
    const stats = { 'stats.attack': 0 }

    if (reason === 'DEFENDED') {
      await Unit.updateMany({}, stats)
    }
    await expire(ctx)
    const planet = await readTarget(ctx)
    expect(planet.ownerId).toBe(String(ctx.owner._id))
    expect(planet.conquests).toHaveLength(0)
    expect((await news(ctx.conqueror._id))[1]).toMatch(new RegExp('^FAILED (' + reason + ')$'))
  })

  it('ignores surviving enemy ships and leaves them in orbit', async () => {
    const ctx = await setup()

    await Unit.updateMany({ type: 'SPACESHIP' }, { 'stats.attack': 0 })
    await addUnitsToPlanet(ctx.owner, ctx.target, [ships(4)])
    await conquer(ctx)
    await Unit.updateMany({}, { 'stats.attack': 0 })
    await expire(ctx)

    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
    const orbit = await Fleet.findOne({ playerId: String(ctx.owner._id), isStationed: true })
    expect(orbit?.units).toMatchObject([{ amount: 4 }])
    const surface = await Surface.findOne({ player: ctx.owner._id, planet: ctx.target._id })
    expect(surface?.units).toHaveLength(0)
  })

  it('fails while a third side without a conquest keeps troops', async () => {
    const ctx = await setup()

    const third = await createPlayer(ctx, 'third')
    await addUnitsToPlanet(third, ctx.target, [troops(1)])
    await conquer(ctx)
    await Unit.updateMany({}, { 'stats.attack': 0 })
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED DEFENDED'])
    // The survivors stay deployed and can try again.
    expect(await Fleet.countDocuments({ isStationed: true, isFinished: false })).toBe(1)
  })

  it.each([
    ['an ally', true],
    ['a rival', false]
  ])('counts the troops of %s that attack and then go home', async (_name, allied) => {
    const ctx = await setup()
    const raider = await createPlayer(ctx, 'raider')
    if (allied) {
      await ally(ctx.conqueror, raider)
    }
    // Alone, the ships of the conqueror would fail and its troops would succeed.
    await conquer(ctx, allied ? [ships()] : [ships(), troops()])
    await Unit.updateMany({}, { 'stats.attack': 0 })
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const raid = [ships(), troops()]
    const attack = await addArrival(ctx, raider, raid, 'ATTACK_FLEET_TYPE', endsAt)
    await processTestTasks([...(await pending('FINISH_CONQUEST_TASK')), attack], ctx.state)

    expect(await battles()).toBe(1)
    const returning = { playerId: String(raider._id), isReturning: true, isFinished: false }
    expect(await Fleet.countDocuments(returning)).toBe(1)
    const winner = allied ? ctx.conqueror : ctx.owner
    expect((await readTarget(ctx)).ownerId).toBe(String(winner._id))
    expect((await news(ctx.conqueror._id))[1]).toBe(allied ? 'SUCCEEDED' : 'FAILED DEFENDED')
  })

  it('fails without a planet slot', async () => {
    const ctx = await setup()
    await conquer(ctx)
    await Race.updateMany({}, { maxPlanetsAllowed: 1 })
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED NO_PLANET_SLOTS'])
  })

  it('fails if the beneficiary and the owner have become allies', async () => {
    const ctx = await setup()
    await conquer(ctx)
    await ally(ctx.conqueror, ctx.owner)
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED FRIENDLY_OWNER'])
  })

  it.each([
    ['the beneficiary', 'conqueror'],
    ['the owner', 'owner']
  ] as const)('ends cleanly when %s no longer exists', async (_name, missing) => {
    const ctx = await setup()
    await conquer(ctx)
    await Player.deleteOne({ _id: ctx[missing]._id })
    await expire(ctx)
    const planet = await readTarget(ctx)
    const expected = missing === 'owner' ? ctx.conqueror : ctx.owner
    expect(planet).toMatchObject({ ownerId: String(expected._id), conquests: [] })
    expect((await news(expected._id))[1]).toBe(missing === 'owner' ? 'SUCCEEDED' : 'FAILED')
  })

  it('fails without troops even if every enemy is destroyed', async () => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(1)])
    await conquer(ctx, [ships(5)])
    await expire(ctx)
    expect(await battles()).toBe(1)
    expect(await Surface.exists({ player: ctx.owner._id, 'units.amount': { $gt: 0 } })).toBeNull()
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED NO_TROOPS'])
  })

  it('has the same requirements with airborne troops', async () => {
    const ctx = await setup()
    await Unit.updateOne({ name: testRaceTroopUnit.name }, { isAirborne: true })
    // an attack that destroys the garrison does not take the planet
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(1)])
    await send(ctx, [ships(), troops(10)], 'ATTACK_FLEET_TYPE')
    await arrive(ctx)
    expect(await battles()).toBe(1)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))

    // a conquest still needs its countdown and the final battle
    await conquer(ctx)
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED'])
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
  })

  it('fails if its troops die in the final battle, with surviving ships', async () => {
    const ctx = await setup()
    await protectShips()
    await addUnitsToPlanet(ctx.owner, ctx.target, [ships(9)])
    await conquer(ctx, [ships(), troops()])
    await expire(ctx)
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED NO_TROOPS'])
  })

  it.each([
    ['during the countdown', -60_000],
    ['in the last second', 0]
  ])('succeeds with ships and allied troops that land %s', async (_name, offset) => {
    const ctx = await setup()
    const partner = await createPlayer(ctx, 'partner')
    await ally(ctx.conqueror, partner)
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(1)])
    await conquer(ctx, [ships(3)])
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const landing = [ships(5), troops(50)]
    await addArrival(ctx, partner, landing, 'DEPLOY_FLEET_TYPE', endsAt + offset)
    if (offset) {
      await arrive(ctx)
      expect(await battles()).toBe(0)
    }
    await expireWithArrivals(ctx)
    expect(await battles()).toBe(1)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
  })

  it('shares one battle with reinforcements, attacks and departures of the last second', async () => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(20)])
    await conquer(ctx, [ships(), troops(1)])
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const raider = await createPlayer(ctx, 'raider')
    await addArrival(ctx, ctx.conqueror, [ships(9), troops(90)], 'DEPLOY_FLEET_TYPE', endsAt)
    await addArrival(ctx, raider, [ships()], 'ATTACK_FLEET_TYPE', endsAt)
    const retreat = await createStartFleetTestTask(
      { ...ctx, fromPlanet: ctx.target, toPlanet: ctx.fromPlanet },
      [ships()],
      'DEPLOY_FLEET_TYPE',
      0,
      endsAt
    )
    await processTestTasks(
      [
        retreat,
        ...(await pending('FINISH_CONQUEST_TASK')),
        ...(await pending('FINISH_FLEET_UNITS_TASK'))
      ],
      ctx.state
    )
    expect(await battles()).toBe(1)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
  })

  it('leaves a conquest fleet of the last second as a deployment', async () => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, [defenses(1)])
    await conquer(ctx)

    await Unit.updateMany({}, { 'stats.attack': 0 })
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const late = await addArrival(ctx, ctx.conqueror, [ships(), troops()], undefined, endsAt)
    await processTestTasks([...(await pending('FINISH_CONQUEST_TASK')), late], ctx.state)
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    expect(await rejections(ctx.conqueror._id)).toEqual([
      'your side is already conquering this planet'
    ])
  })

  async function rivals(ctx: Context) {
    const rival = await createPlayer(ctx, 'rival')
    await send(ctx, [ships(9), troops(90)])
    await addArrival(ctx, rival, [ships(), troops()])
    await arrive(ctx)
    return rival
  }

  it('decides rival conquests that expire together in one battle', async () => {
    const ctx = await setup()
    const rival = await rivals(ctx)
    await expire(ctx)
    expect(await battles()).toBe(1)
    expect(await readTarget(ctx)).toMatchObject({
      ownerId: String(ctx.conqueror._id),
      conquests: []
    })
    expect(await news(rival._id)).toEqual(['STARTED', 'FAILED NO_FORCES'])
  })

  it('gives the planet to the first task if the conquerors have become allies', async () => {
    const ctx = await setup()
    const rival = await rivals(ctx)
    await ally(ctx.conqueror, rival)
    await expire(ctx)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
    expect(await news(rival._id)).toEqual(['STARTED', 'FAILED FRIENDLY_OWNER'])
  })

  it.each([true, false])('settles different expiries, allied: %s', async (allied) => {
    const ctx = await setup()
    const rival = await rivals(ctx)

    const [first, second] = await pending('FINISH_CONQUEST_TASK')
    const later = second.executeTaskAt! + 60_000
    await Task.updateOne({ _id: second._id }, { executeTaskAt: later })
    await Planet.updateOne({ _id: ctx.target._id }, { $set: { 'conquests.1.endsAt': later } })
    if (allied) {
      await ally(ctx.conqueror, rival)
    } else {
      // Only the ships of the rival remain after the first expiry.
      await Unit.updateMany({ type: 'SPACESHIP' }, { 'stats.attack': 0, 'stats.health': 1e6 })
    }
    await processTestTasks([first], ctx.state)
    const planet = await readTarget(ctx)
    expect(planet.ownerId).toBe(String(ctx.conqueror._id))
    expect(planet.conquests).toHaveLength(allied ? 0 : 1)
    expect((await Task.findById(second._id))?.status).toBe(allied ? 'CANCELLED' : 'PENDING')
  })

  it.each([
    ['first', FIRST_ID, LAST_ID],
    ['later', LAST_ID, FIRST_ID]
  ])(
    'gives the last slot to the fleet sent first: the other one %s',
    async (sent, parentTaskId, _id) => {
      const ctx = await setup()
      const { conqueror, target } = ctx
      await conquer(ctx)
      const other = await addConquest(ctx, { _id, parentTaskId })
      const { planets } = await Player.findById(conqueror._id).orFail()
      await Race.updateMany({}, { maxPlanetsAllowed: planets.colonies.length + 1 })
      await expire(ctx)
      const won = await Planet.find({
        _id: { $in: [target._id, other._id] },
        ownerId: String(conqueror._id)
      })
      expect(won.map(({ _id }) => String(_id))).toEqual([
        String(sent === 'first' ? other._id : target._id)
      ])
      expect((await news(conqueror._id)).sort()).toEqual([
        'FAILED NO_PLANET_SLOTS',
        'STARTED',
        'SUCCEEDED'
      ])
    }
  )

  // The order of the expiries depends on their fleets, not on the planets.
  it.each([
    ['first', FIRST_ID, LAST_ID, 'conqueror'],
    ['later', LAST_ID, FIRST_ID, 'owner']
  ])(
    'at the planet limit, losing a colony %s decides a conquest',
    async (_name, parentTaskId, _id, winner) => {
      const ctx = await setup()
      const { conqueror } = ctx
      const raider = await createPlayer(ctx, 'raider')
      await conquer(ctx)
      // The conqueror loses this colony in the second when it wins the target.
      const colony = await addConquest(ctx, {
        _id,
        parentTaskId,
        ownerId: String(conqueror._id)
      })
      await Surface.deleteMany({ planet: colony._id })
      await Planet.updateOne({ _id: colony._id }, { 'conquests.0.playerId': String(raider._id) })
      await addUnitsToPlanet(raider, colony, [troops(3)])
      await Player.updateOne({ _id: conqueror._id }, { $push: { 'planets.colonies': colony._id } })
      const { planets } = await Player.findById(conqueror._id).orFail()
      const limit = planets.colonies.length
      await Race.updateMany({}, { maxPlanetsAllowed: limit })
      await expire(ctx)

      expect((await Planet.findById(colony._id))?.ownerId).toBe(String(raider._id))
      const expected = winner === 'conqueror' ? conqueror : ctx.owner
      expect((await readTarget(ctx)).ownerId).toBe(String(expected._id))
      const after = await Player.findById(conqueror._id).orFail()
      expect(after.planets.colonies.length).toBeLessThanOrEqual(limit)
      expect(after.planets.colonies.map(String)).not.toContain(String(colony._id))
    }
  )

  it('leaves the last slot to a colonization of the same second', async () => {
    const ctx = await setup()
    const { conqueror, target } = ctx
    await conquer(ctx)
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const free = await Planet.create({
      ...target.toObject(),
      _id: new Types.ObjectId(LAST_ID),
      ownerId: null,
      exploredBy: [String(conqueror._id)],
      coordinates: { galaxy: 1, sector: 1, system: 1, planet: 12 }
    })
    const colonizer = [ships(), troops()]
    await addArrival({ ...ctx, target: free }, conqueror, colonizer, 'COLONIZE_FLEET_TYPE', endsAt)
    const { planets } = await Player.findById(conqueror._id).orFail()
    await Race.updateMany({}, { maxPlanetsAllowed: planets.colonies.length + 1 })
    await expireWithArrivals(ctx)
    expect((await Planet.findById(free._id))?.ownerId).toBe(String(conqueror._id))
    expect((await news(conqueror._id))[1]).toBe('FAILED NO_PLANET_SLOTS')
  })

  it('lets units built in the last second defend the planet', async () => {
    const ctx = await setup()
    const { owner, target } = ctx
    await conquer(ctx)
    await Unit.updateMany({}, { 'stats.attack': 0 })
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const unit = await Unit.findOne({ name: testRaceTroopUnit.name }).orFail()
    const build = {
      unitId: String(unit._id),
      unitType: unit.type,
      amount: 1,
      energy: 0,
      resourceCost: 10
    }
    const finish = await Task.create({
      type: 'FINISH_BUILD_UNITS_TASK',
      data: {
        playerId: String(owner._id),
        planetId: String(target._id),
        build: { ...build, duration: 1000 }
      },
      executeTaskAt: endsAt,
      status: 'PENDING',
      isCancellable: true,
      history: []
    })
    const active = {
      ...build,
      unitName: unit.name,
      taskId: String(finish._id),
      executeTaskAt: endsAt
    }
    await Planet.updateOne({ _id: target._id }, { 'unitBuild.troops.activeBuild': active })
    await processTestTasks([...(await pending('FINISH_CONQUEST_TASK')), finish], ctx.state)
    expect((await Task.findById(finish._id))?.errorCode).toBeNull()
    expect((await news(ctx.conqueror._id))[1]).toBe('FAILED DEFENDED')
  })

  it.each([
    ['in the second of the transfer', 0],
    ['after the transfer', 60_000]
  ])('leaves in orbit a fleet of the previous owner that comes back %s', async (_name, offset) => {
    const ctx = await setup()
    await conquer(ctx)
    await Unit.updateMany({}, { 'stats.attack': 0 })
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    await addArrival(ctx, ctx.owner, [ships(2)], 'ATTACK_FLEET_TYPE', endsAt + offset)
    await Fleet.updateOne({ playerId: String(ctx.owner._id) }, { isReturning: true })
    if (offset) {
      await expire(ctx)
      await arrive(ctx)
    } else {
      await expireWithArrivals(ctx)
    }
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
    const orbits = await Fleet.find({ isStationed: true, isFinished: false })
    expect(orbits).toMatchObject([{ playerId: String(ctx.owner._id), units: [{ amount: 2 }] }])
  })

  it('lets a probe of the last second report the new owner', async () => {
    const ctx = await setup()
    const scout = await createPlayer(ctx, 'scout')
    await conquer(ctx)
    const { endsAt } = (await readTarget(ctx)).conquests[0]
    const probe = [{ unitName: testRaceProbeUnit.name, amount: 1 }]
    const flight = await addArrival(ctx, scout, probe, 'EXPLORE_FLEET_TYPE', endsAt)
    await processTestTasks([...(await pending('FINISH_CONQUEST_TASK')), flight], ctx.state)
    expect(await Message.findOne({ type: 'EXPLORATION_REPORT_MESSAGE' })).toMatchObject({
      data: { planet: { isUnderConquer: false, owner: { playerId: String(ctx.conqueror._id) } } }
    })
  })

  it('rolls back everything after a failure and settles once on retry', async () => {
    const ctx = await setup()
    await addUnitsToPlanet(ctx.owner, ctx.target, [troops(1)])
    await conquer(ctx, [ships(3), troops(30)])
    const expiries = await pending('FINISH_CONQUEST_TASK')
    const failure = jest.spyOn(Player, 'updateOne').mockImplementationOnce(() => {
      throw new Error('database failure')
    })
    await expect(processTestTasks(expiries, ctx.state)).rejects.toThrow('database failure')
    failure.mockRestore()
    expect(await readTarget(ctx)).toMatchObject({ ownerId: String(ctx.owner._id) })
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
    expect(await battles()).toBe(0)

    await processTestTasks(expiries, ctx.state)
    await processTestTasks(expiries, ctx.state)
    expect((await readTarget(ctx)).ownerId).toBe(String(ctx.conqueror._id))
    expect(await battles()).toBe(1)
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'SUCCEEDED'])
  })
})

describe('alliance changes', () => {
  async function command(ctx: Context, player: IPlayerDocument, order: AllianceCommand) {
    const data = { playerId: String(player._id), command: order }
    return Task.create(createTask({ type: 'ALLIANCE_TASK', data }))
  }
  async function run(ctx: Context, player: IPlayerDocument, order: AllianceCommand) {
    const task = await command(ctx, player, order)
    await processTestTasks([task], ctx.state)
    expect((await Task.findById(task._id))?.errorCode).toBeNull()
  }
  async function accept(ctx: Context, player: IPlayerDocument, allianceId: string) {
    const invitation = await Message.create({
      type: 'ALLIANCE_INVITATION',
      playerId: String(player._id),
      createdAt: 0,
      data: { allianceId, name: '', sender: '', accepted: false, expiresAt: Infinity }
    })
    return command(ctx, player, { action: 'accept', messageId: String(invitation._id) })
  }
  const withdraw = (ctx: Context, units: { unitName: string; amount: number }[]) =>
    send({ ...ctx, fromPlanet: ctx.target, toPlanet: ctx.fromPlanet }, units, 'DEPLOY_FLEET_TYPE')

  // The conquest of the target, with units of an ally there too.
  async function sharedConquest(founder: 'conqueror' | 'partner' = 'conqueror') {
    const ctx = await setup()
    const partner = await createPlayer(ctx, 'partner')
    const members = founder === 'partner' ? [partner, ctx.conqueror] : [ctx.conqueror, partner]
    const allianceId = String((await ally(...members))._id)
    await conquer(ctx, [ships()])
    await addUnitsToPlanet(partner, ctx.target, [troops(3)])
    return { ctx, partner, allianceId }
  }
  async function expectCancelled(ctx: Context, reason: string) {
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    expect(await pending('FINISH_CONQUEST_TASK')).toHaveLength(0)
    expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED ' + reason])
    expect(await battles()).toBe(0)
  }

  it.each(['leave', 'kick'] as const)(
    'cancel the conquest when the last ally there goes: %s',
    async (action) => {
      const { ctx, partner, allianceId } = await sharedConquest()
      await withdraw(ctx, [ships()])
      expect((await readTarget(ctx)).conquests).toHaveLength(1)
      if (action === 'leave') {
        await run(ctx, partner, { action, allianceId })
      } else {
        await run(ctx, ctx.conqueror, { action, allianceId, target: 'partner' })
      }
      await expectCancelled(ctx, 'NO_FORCES')
    }
  )

  it('keep the conquest while the beneficiary or another ally stays', async () => {
    const { ctx, partner, allianceId } = await sharedConquest()
    const third = await createPlayer(ctx, 'third')
    await Alliance.updateOne({ _id: allianceId }, { $push: { members: String(third._id) } })
    await addUnitsToPlanet(third, ctx.target, [troops(1)])
    await run(ctx, partner, { action: 'leave', allianceId })
    await withdraw(ctx, [ships()])
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
  })

  it.each([true, false])(
    'check a beneficiary that leaves its alliance, with own units: %s',
    async (hasUnits) => {
      const { ctx, allianceId } = await sharedConquest('partner')
      if (!hasUnits) {
        await withdraw(ctx, [ships()])
      }
      await run(ctx, ctx.conqueror, { action: 'leave', allianceId })
      if (hasUnits) {
        expect((await readTarget(ctx)).conquests).toHaveLength(1)
      } else {
        await expectCancelled(ctx, 'NO_FORCES')
      }
    }
  )

  it.each(['conqueror', 'owner'] as const)(
    'cancel for good when the %s joins the other side',
    async (guest) => {
      const ctx = await setup()
      await conquer(ctx)
      const founder = guest === 'owner' ? ctx.conqueror : ctx.owner
      const allianceId = String((await ally(founder))._id)
      await processTestTasks([await accept(ctx, ctx[guest], allianceId)], ctx.state)
      await expectCancelled(ctx, 'FRIENDLY_OWNER')
      await run(ctx, ctx[guest], { action: 'leave', allianceId })
      expect((await readTarget(ctx)).conquests).toHaveLength(0)
    }
  )

  it.each([false, true])(
    'apply before an expiry of the same second, with an attack: %s',
    async (attacked) => {
      const ctx = await setup()
      const raider = await createPlayer(ctx, 'raider')
      await conquer(ctx)
      const { endsAt } = (await readTarget(ctx)).conquests[0]
      const joining = await accept(ctx, ctx.conqueror, String((await ally(ctx.owner))._id))
      await Task.updateOne({ _id: joining._id }, { executeTaskAt: endsAt })
      const second = [
        (await Task.findById(joining._id))!,
        ...(await pending('FINISH_CONQUEST_TASK'))
      ]
      if (attacked) {
        second.push(await addArrival(ctx, raider, [ships()], 'ATTACK_FLEET_TYPE', endsAt))
      }
      await processTestTasks(second, ctx.state)
      expect(await battles()).toBe(attacked ? 1 : 0)
      expect((await readTarget(ctx)).ownerId).toBe(String(ctx.owner._id))
      expect(await news(ctx.conqueror._id)).toEqual(['STARTED', 'FAILED FRIENDLY_OWNER'])
      expect(await Task.countDocuments({ type: 'FINISH_CONQUEST_TASK', status: 'CANCELLED' })).toBe(
        1
      )
    }
  )

  it('keep both conquests of rivals that become allies', async () => {
    const ctx = await setup()
    const rival = await createPlayer(ctx, 'rival')
    await send(ctx, [ships()])
    await addArrival(ctx, rival, [ships()])
    await arrive(ctx)
    const allianceId = String((await ally(ctx.conqueror))._id)
    await processTestTasks([await accept(ctx, rival, allianceId)], ctx.state)
    expect((await readTarget(ctx)).conquests).toHaveLength(2)
  })

  it('check every conquest of a player separately, and none when the alliance ends', async () => {
    const { ctx, partner, allianceId } = await sharedConquest()
    const other = await addConquest(ctx)
    await withdraw(ctx, [ships()])
    await run(ctx, partner, { action: 'leave', allianceId })
    expect((await readTarget(ctx)).conquests).toHaveLength(0)
    expect((await Planet.findById(other._id))?.conquests).toHaveLength(1)
    // Only the last member can end an alliance.
    await run(ctx, ctx.conqueror, { action: 'leave', allianceId })
    expect((await Planet.findById(other._id))?.conquests).toHaveLength(1)
  })

  it('do not look for conquests if the members stay the same', async () => {
    const { ctx, allianceId } = await sharedConquest()
    const search = jest.spyOn(planetRepository, 'findPlanetsUnderConquestBy')
    await run(ctx, ctx.conqueror, { action: 'edit', allianceId, description: 'x', cover: '' })
    await run(ctx, ctx.conqueror, { action: 'invite', allianceId, target: 'owner' })
    expect(search).not.toHaveBeenCalled()
    search.mockRestore()
  })

  it('roll back together with the cancellation', async () => {
    const { ctx, partner, allianceId } = await sharedConquest()
    await withdraw(ctx, [ships()])
    const leave = await command(ctx, partner, { action: 'leave', allianceId })
    const failure = jest.spyOn(Message.prototype, 'save').mockImplementationOnce(() => {
      throw new Error('database failure')
    })
    await expect(processTestTasks([leave], ctx.state)).rejects.toThrow('database failure')
    failure.mockRestore()
    expect((await Alliance.findById(allianceId))?.members).toHaveLength(2)
    expect((await readTarget(ctx)).conquests).toHaveLength(1)
    expect(await pending('FINISH_CONQUEST_TASK')).toHaveLength(1)
    await processTestTasks([leave], ctx.state)
    await expectCancelled(ctx, 'NO_FORCES')
  })
})

it('never offers a planet under conquest as a home', async () => {
  const ctx = await setup({ neutral: true })
  await Planet.updateOne({ _id: ctx.target._id }, { isExplored: false })
  const homes = async () => (await planetRepository.findAvailablePrincipalPlanetIds()).map(String)
  expect(await homes()).toContain(String(ctx.target._id))
  await conquer(ctx)
  expect(await homes()).not.toContain(String(ctx.target._id))
})
