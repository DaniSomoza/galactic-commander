import playerRepository from '../infrastructure/mongodb/repositories/playerRepository'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import Alliance from '../infrastructure/mongodb/models/AllianceModel'
import { text } from 'node:stream/consumers'
import { openBattleReport } from '../infrastructure/mongodb/repositories/battleReportRepository'
import { BattleReference, PublicBattleReport } from '../domain/combat/resolveBattle'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import { FleetTypes } from '../domain/types/IFleet'
import surfaceControl from '../domain/combat/surfaceControl'
import {
  getFleetTestContext,
  addUnitsToPlanet,
  createStartFleetTestTask,
  processTestTasks,
  FleetTestContext
} from './helpers/fleetTestHelpers'
import { testRaceSpaceshipUnit, testRaceTroopUnit, testRaceProbeUnit } from './mocks/unitMocks'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import Message from '../infrastructure/mongodb/models/MessageModel'

const ship = (amount = 1) => ({ unitName: testRaceSpaceshipUnit.name, amount })
const troops = (amount = 1) => ({ unitName: testRaceTroopUnit.name, amount })
const tasks = getTaskModel()
async function setup() {
  const ctx = await getFleetTestContext()
  const { player, fromPlanet, toPlanet } = ctx
  for (const planet of [fromPlanet, toPlanet]) {
    planet.exploredBy = [String(player._id)]
    await planet.save()
  }
  // these tests count the cargo, not the production
  await Planet.updateOne({ _id: toPlanet._id }, { resourceQuality: 0 })
  await Player.updateOne(
    { _id: player._id },
    {
      $push: {
        perks: {
          type: 'Race',
          sourceName: 'race',
          sourceId: 'race',
          bonus: { MAX_FLEETS_ALLOWED_BONUS: 4 }
        }
      }
    }
  )
  await Planet.updateOne({ _id: fromPlanet._id }, { resources: 10000 })
  await addUnitsToPlanet(player, fromPlanet, [ship(8), troops(25)])
  return ctx
}
async function launch(
  ctx: FleetTestContext,
  units: ReturnType<typeof ship>[],
  type: FleetTypes = 'DEPLOY_FLEET_TYPE',
  resources = 0,
  deposit?: number
) {
  const start = await createStartFleetTestTask(ctx, units, type, resources, undefined, deposit)
  await processTestTasks([start], ctx.state)
  expect((await tasks.findById(start._id))?.errorCode).toBeNull()
  return tasks.findOne({ parentTaskId: String(start._id) }).orFail()
}
const arrive = async (ctx: FleetTestContext) =>
  processTestTasks(await tasks.find({ status: 'PENDING' }), ctx.state)
const active = () => Fleet.find({ isFinished: false })
const stock = async (ctx: FleetTestContext) =>
  (await Planet.findById(ctx.toPlanet._id).orFail()).resources

test('a transport cannot authorize a deposit larger than the cargo', async () => {
  const ctx = await setup()
  const arrival = await launch(ctx, [ship()], 'TRANSPORT_FLEET_TYPE', 100, 50)
  const before = await stock(ctx)
  await Fleet.updateOne({ taskId: String(arrival._id) }, { $set: { deposit: 101 } })
  await arrive(ctx)
  expect((await tasks.findById(arrival._id))?.errorCode).toBe('INVALID_FLEET')
  expect(await stock(ctx)).toBe(before)
})

test('a malformed owner does not block the other arrivals in the bulk read', async () => {
  const ctx = await setup()
  const broken = await launch(ctx, [ship()])
  const valid = await launch(ctx, [ship()])
  await Fleet.updateOne({ taskId: String(broken._id) }, { playerId: 'invalid' })
  await arrive(ctx)
  expect((await tasks.findById(broken._id))?.errorCode).toBe('INVALID_PLAYER')
  expect((await tasks.findById(valid._id))?.status).toBe('PROCESSED')
})

test('a missing unit reference rejects only its arrival and leaves other missions intact', async () => {
  const ctx = await setup()
  const broken = await launch(ctx, [ship(), troops()], 'ATTACK_FLEET_TYPE')
  const valid = await launch(ctx, [ship()])
  expect(broken.executeTaskAt).toBe(valid.executeTaskAt)
  await Unit.deleteOne({ name: troops().unitName })
  await arrive(ctx)
  expect((await tasks.findById(broken._id))?.errorCode).toBe('INVALID_FLEET')
  expect((await tasks.findById(valid._id))?.status).toBe('PROCESSED')
  expect(await Fleet.countDocuments({ isStationed: true })).toBe(1)
  expect(await Message.countDocuments({ type: 'BATTLE_REPORT_MESSAGE' })).toBe(0)
})

test('a duplicate unit in the flight still fails without an arrival snapshot', async () => {
  const ctx = await setup()
  const arrival = await launch(ctx, [ship(), troops()])
  const flight = await Fleet.findOne({ taskId: String(arrival._id) }).orFail()
  await flight.updateOne({ $set: { 'units.1.unit': flight.units[0].unit } })
  await arrive(ctx)
  expect((await tasks.findById(arrival._id))?.errorCode).toBe('INVALID_FLEET')
  expect(await Fleet.countDocuments({ isStationed: true })).toBe(0)
  expect(await Surface.countDocuments({ planet: ctx.toPlanet._id })).toBe(0)
})

test('arrival uses current units, cargo and deposit from the flight', async () => {
  const ctx = await setup()
  const arrival = await launch(ctx, [ship(2), troops(3)], 'TRANSPORT_FLEET_TYPE', 900, 600)
  const before = await stock(ctx)
  await Fleet.updateOne(
    { taskId: String(arrival._id) },
    {
      $set: { 'units.0.amount': 1, 'units.1.amount': 2, resources: 400, deposit: 150 }
    }
  )
  await arrive(ctx)
  expect(await stock(ctx)).toBe(before + 150)
  const [back] = await active()
  expect(back).toMatchObject({
    isReturning: true,
    resources: 250,
    units: [{ amount: 1 }, { amount: 2 }]
  })
  expect((await tasks.findById(back.taskId).orFail()).data).toEqual({ fleetId: String(back._id) })
})

test('simultaneous arrivals merge, splitting drops excess, and the next order picks up surface troops', async () => {
  const ctx = await setup()
  await launch(ctx, [ship(), troops(10)], 'DEPLOY_FLEET_TYPE', 900)
  await launch(ctx, [ship(), troops(5)], 'DEPLOY_FLEET_TYPE', 900)
  const reads = jest.spyOn(playerRepository, 'findFlightPlayers')
  try {
    await arrive(ctx)
    expect(reads).toHaveBeenCalledTimes(1)
    expect(reads).toHaveBeenCalledWith([String(ctx.player._id)])
  } finally {
    reads.mockRestore()
  }
  const since = ctx.state.lastProcessedTime
  expect(await active()).toMatchObject([
    {
      isStationed: true,
      resources: 1800,
      stationedAt: since,
      units: [{ amount: 2 }, { amount: 15 }]
    }
  ])
  const reverse = { ...ctx, fromPlanet: ctx.toPlanet, toPlanet: ctx.fromPlanet }
  await Player.updateOne({ _id: ctx.player._id }, { perks: [] })
  const [orbit] = await active()
  await launch(reverse, [ship()])
  expect((await Fleet.findOne({ isStationed: false, isFinished: false }).orFail())._id).not.toEqual(
    orbit._id
  )
  expect(await fleetRepository.countActive(String(ctx.player._id))).toBe(1)
  expect(await active()).toHaveLength(2)
  expect(await stock(ctx)).toBe(800)
  expect(await Surface.findOne({ planet: ctx.toPlanet._id })).toMatchObject({
    units: [{ amount: 5 }]
  })
  await arrive(ctx)
  await launch(ctx, [ship()])
  await arrive(ctx)
  expect(await active()).toMatchObject([{ stationedAt: since, resources: 1000 }])
  await launch(reverse, [ship(2), troops(15)])
  expect(await active()).toMatchObject([
    { resources: 1000, units: [{ amount: 2 }, { amount: 15 }] }
  ])
  expect((await Surface.findOne({ planet: ctx.toPlanet._id }))?.units).toHaveLength(0)
})

test('a flight blocks whole, split and local departures from orbit', async () => {
  const ctx = await setup()
  const { player, state, toPlanet, fromPlanet } = ctx
  await Player.updateOne({ _id: player._id }, { perks: [] })
  await launch(ctx, [ship(2)], 'DEPLOY_FLEET_TYPE', 900)
  await arrive(ctx)
  const [orbit] = await active()
  await launch(ctx, [ship()])
  for (const [amount, destination, mission] of [
    [2, fromPlanet, 'DEPLOY_FLEET_TYPE'],
    [1, fromPlanet, 'DEPLOY_FLEET_TYPE'],
    [2, toPlanet, 'ATTACK_FLEET_TYPE'],
    [2, toPlanet, 'TRANSPORT_FLEET_TYPE']
  ] as const) {
    const order = await createStartFleetTestTask(
      { ...ctx, fromPlanet: toPlanet, toPlanet: destination },
      [ship(amount)],
      mission,
      0,
      undefined,
      mission === 'TRANSPORT_FLEET_TYPE' ? 0 : undefined
    )
    await processTestTasks([order], state)
    expect((await tasks.findById(order._id))?.errorCode).toBe('NO_FLEET_SLOTS_AVAILABLE')
  }
  expect(await Fleet.findById(orbit._id)).toMatchObject({
    isStationed: true,
    resources: 900,
    units: [{ amount: 2 }]
  })
  expect(await fleetRepository.countActive(String(player._id))).toBe(1)
})

test('transport deposits once and returns the remainder, including a one second orbital unload', async () => {
  const ctx = await setup()
  await launch(ctx, [ship()], 'TRANSPORT_FLEET_TYPE', 700, 250)
  await arrive(ctx)
  const id = String(ctx.player._id)
  expect(await fleetRepository.countActive(id)).toBe(1)
  expect(await stock(ctx)).toBe(250)
  expect(await active()).toMatchObject([{ isReturning: true, resources: 450 }])
  await arrive(ctx)
  expect(await fleetRepository.countActive(id)).toBe(0)
  await launch(ctx, [ship(), troops()], 'DEPLOY_FLEET_TYPE', 600)
  await arrive(ctx)
  const [orbit] = await active()
  const local = { ...ctx, fromPlanet: ctx.toPlanet }
  const arrival = await launch(local, [ship(), troops()], 'TRANSPORT_FLEET_TYPE', 600, 400)
  expect(arrival.executeTaskAt).toBe(ctx.state.lastProcessedTime + 1000)
  expect(await fleetRepository.countActive(id)).toBe(1)
  await arrive(ctx)
  expect(await fleetRepository.countActive(id)).toBe(0)
  expect(await stock(ctx)).toBe(650)
  expect(await active()).toMatchObject([
    { _id: orbit._id, isStationed: true, stationedAt: orbit.stationedAt, resources: 200 }
  ])
  await launch(local, [ship(), troops()], 'ATTACK_FLEET_TYPE', 200)
  await arrive(ctx)
  expect(await stock(ctx)).toBe(0)
  expect(await active()).toMatchObject([{ stationedAt: orbit.stationedAt, resources: 850 }])
})

test('transport cannot promise more than its cargo', async () => {
  const ctx = await setup()
  const invalid = await createStartFleetTestTask(
    ctx,
    [ship()],
    'TRANSPORT_FLEET_TYPE',
    20,
    undefined,
    21
  )
  await processTestTasks([invalid], ctx.state)
  expect((await tasks.findById(invalid._id))?.errorCode).toBe('INVALID_RESOURCES')
  expect(await active()).toHaveLength(0)
})

test.each([500, 1000])(
  'attack with %i aboard loots only free capacity after transport unloads',
  async (resources) => {
    const ctx = await setup()
    await launch(ctx, [ship()], 'ATTACK_FLEET_TYPE', resources)
    await launch(ctx, [ship()], 'TRANSPORT_FLEET_TYPE', 800, 700)
    await arrive(ctx)
    expect(await stock(ctx)).toBe(700 - (1000 - resources))
    expect((await active()).map((f) => f.resources).sort((a, b) => a - b)).toEqual([100, 1000])
  }
)

test('a successful claim lands the existing orbit with its cargo and ends the flight', async () => {
  const ctx = await setup()
  await launch(ctx, [ship()], 'DEPLOY_FLEET_TYPE', 200)
  await arrive(ctx)
  await launch(ctx, [ship(), troops()], 'COLONIZE_FLEET_TYPE', 300)
  await arrive(ctx)
  expect(await active()).toHaveLength(0)
  expect(await stock(ctx)).toBe(500)
  expect(await Surface.findOne({ planet: ctx.toPlanet._id })).toMatchObject({
    units: [{ amount: 2 }, { amount: 1 }]
  })
})

test('two orbits can move in turn with one flight slot', async () => {
  const ctx = await setup()
  const { player, toPlanet } = ctx
  await Player.updateOne({ _id: player._id }, { perks: [] })
  const other = await Planet.create({
    ...toPlanet.toObject(),
    _id: undefined,
    coordinates: { ...toPlanet.toObject().coordinates, sector: 4 }
  })
  const id = String(player._id)
  const unit = await Unit.findOne({ name: ship().unitName }).orFail()
  const since = ctx.state.lastProcessedTime
  for (const planet of [toPlanet, other]) {
    await Fleet.create({
      playerId: id,
      fromPlanet: ctx.fromPlanet,
      toPlanet: planet,
      units: [{ unit, amount: 1 }],
      isStationed: true,
      stationedAt: since,
      startedAt: since,
      arriveAt: since,
      duration: 0,
      fleetType: 'DEPLOY_FLEET_TYPE'
    })
  }
  expect(await active()).toHaveLength(2)
  expect(await fleetRepository.countActive(id)).toBe(0)
  await launch({ ...ctx, fromPlanet: toPlanet, toPlanet: ctx.fromPlanet }, [ship()])
  expect(await fleetRepository.countActive(id)).toBe(1)
  await arrive(ctx)
  expect(await active()).toMatchObject([{ isStationed: true, toPlanet: other._id }])
  await launch({ ...ctx, fromPlanet: other, toPlanet: ctx.fromPlanet }, [ship()])
  expect(await fleetRepository.countActive(id)).toBe(1)
})

test('surface control uses ownership, then oldest troops and stable ties', () => {
  const present = [
    { id: 'b', stationedAt: 2, side: 'B', troops: 1 },
    { id: 'a', stationedAt: 2, side: 'A', troops: 1 }
  ]
  expect(surfaceControl('C', present)).toBe('C')
  expect(surfaceControl(null, present)).toBe('A')
  present[0].stationedAt = 1
  expect(surfaceControl(null, present)).toBe('B')
  expect(
    surfaceControl(
      null,
      present.map((p) => ({ ...p, troops: 0 }))
    )
  ).toBeUndefined()
})

test('exploration reports orbital units without the hold', async () => {
  const ctx = await setup()
  await launch(ctx, [ship()], 'DEPLOY_FLEET_TYPE', 222)
  await arrive(ctx)
  await addUnitsToPlanet(ctx.player, ctx.toPlanet, [troops()])
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  const source = await Surface.findOne({ planet: ctx.fromPlanet._id }).orFail()
  source.units.push({ unit: await Unit.findOne({ name: probe.unitName }).orFail(), amount: 1 })
  await source.save()
  await launch(ctx, [probe], 'EXPLORE_FLEET_TYPE')
  await arrive(ctx)
  const message = await Message.findOne({ type: 'EXPLORATION_REPORT_MESSAGE' }).orFail()
  expect(message.data).toMatchObject({
    planet: { resources: 0 },
    units: [{ units: [{ amount: 1 }] }, { orbit: true, units: [{ amount: 1 }] }]
  })
  expect(JSON.stringify(message.data)).not.toContain('"resources":222')
})

async function presence(ctx: FleetTestContext, since: number, cargo: number) {
  const other = await Player.create({
    ...ctx.player.toObject(),
    _id: undefined,
    user: { username: 'visitor', email: 'visitor@test.org' }
  })
  const units = await Unit.find({ name: { $in: [ship().unitName, troops().unitName] } })
  await Fleet.create({
    playerId: String(other._id),
    fromPlanet: ctx.fromPlanet,
    toPlanet: ctx.toPlanet,
    units: units.map((unit) => ({ unit, amount: 1 })),
    isStationed: true,
    stationedAt: since,
    resources: cargo,
    arriveAt: since,
    startedAt: since,
    duration: 0,
    fleetType: 'DEPLOY_FLEET_TYPE'
  })
  return other
}

async function battleReport(ctx: FleetTestContext) {
  const inbox = await Message.findOne({
    type: 'BATTLE_REPORT_MESSAGE',
    playerId: String(ctx.player._id)
  }).orFail()
  const stream = await openBattleReport((inbox.data as BattleReference).reportId)
  return JSON.parse(await text(stream!)) as PublicBattleReport
}

test.each([true, false])(
  'orbital cargo drops in time for loot, including local defense (home=%s)',
  async (home) => {
    const ctx = await setup()
    if (home) {
      ctx.toPlanet = ctx.fromPlanet
    }
    const other = await presence(ctx, 0, 350)
    await addUnitsToPlanet(other, ctx.toPlanet, [troops()])
    const start = await launch(ctx, [ship(8), troops(12)], 'ATTACK_FLEET_TYPE')
    if (home) {
      expect(start.executeTaskAt).toBe(ctx.state.lastProcessedTime + 1000)
    }
    await arrive(ctx)
    const report = await battleReport(ctx)
    expect(report.result.winner).toBe(ctx.player.user.username)
    expect(
      report.result.stacks.find((s) => s.player === 'visitor' && s.unit.role === 'troop')
    ).toMatchObject({ surface: 1, orbit: 1, alive: 0 })
    expect(await Fleet.countDocuments({ playerId: String(other._id), isFinished: false })).toBe(0)
    expect(
      (await Surface.findOne({ player: other._id, planet: ctx.toPlanet._id }))?.units
    ).toHaveLength(0)
    if (home) {
      expect(await active()).toHaveLength(0)
      expect(await stock(ctx)).toBe(10352)
    } else {
      expect(await stock(ctx)).toBe(0)
      expect(await active()).toMatchObject([{ isReturning: true, resources: 350 }])
    }
  }
)

test.each(['allied', 'neutral', 'undated visitor'])(
  'round one belongs to the controlling side (%s)',
  async (kind) => {
    const ctx = await setup()
    await launch(ctx, [ship(), troops()], 'DEPLOY_FLEET_TYPE')
    await arrive(ctx)
    const [orbit] = await active()
    const other = await presence(ctx, orbit.stationedAt! + 1, 0)
    if (kind === 'undated visitor') {
      await Fleet.updateOne({ playerId: String(other._id) }, { $unset: { stationedAt: 1 } })
      await addUnitsToPlanet(other, ctx.toPlanet, [troops()])
    }
    const owner = await Player.create({
      ...ctx.player.toObject(),
      _id: undefined,
      user: { username: 'owner1', email: 'owner@test.org' }
    })
    if (kind === 'allied') {
      await Planet.updateOne({ _id: ctx.toPlanet._id }, { ownerId: String(owner._id) })
      await Alliance.create({
        name: 'Together',
        members: [String(owner._id), String(other._id)],
        founder: String(owner._id)
      })
    }
    await Unit.updateOne({ name: ship().unitName }, { 'stats.attack': 0 })
    await Unit.updateOne({ name: troops().unitName }, { 'stats.health': 100 })
    await launch({ ...ctx, fromPlanet: ctx.toPlanet }, [ship(), troops()], 'ATTACK_FLEET_TYPE')
    await arrive(ctx)
    const { result } = await battleReport(ctx)
    const first = result.rounds.find((r) => r.turn === 1)!
    expect(first.volleys.map((v) => result.stacks[v.attacker].player)).toEqual([
      kind === 'allied' ? 'visitor' : ctx.player.user.username
    ])
  }
)

test('a deleted orbital owner fights as an independent NPC without blocking settlement', async () => {
  const ctx = await setup()
  const other = await presence(ctx, 0, 350)
  await Player.deleteOne({ _id: other._id })
  const arrival = await launch(ctx, [ship(8), troops(12)], 'ATTACK_FLEET_TYPE')
  await arrive(ctx)
  expect((await tasks.findById(arrival._id))?.status).toBe('PROCESSED')
  const { result } = await battleReport(ctx)
  expect(result.players).toContainEqual(
    expect.objectContaining({ player: 'NPC #1', side: 'NPC #1', bonuses: [] })
  )
  expect(await Message.countDocuments({ playerId: String(other._id) })).toBe(0)
  expect(await active()).toMatchObject([{ isReturning: true, resources: 350 }])
})

test('an order due at battle time cannot evacuate the orbit before combat', async () => {
  const ctx = await setup()
  const other = await presence(ctx, 0, 50)
  await Planet.updateOne({ _id: ctx.toPlanet._id }, { $push: { exploredBy: String(other._id) } })
  const attack = await launch(ctx, [ship(8), troops(12)], 'ATTACK_FLEET_TYPE')
  const escape = await createStartFleetTestTask(
    { ...ctx, player: other, fromPlanet: ctx.toPlanet },
    [ship(), troops()],
    'TRANSPORT_FLEET_TYPE',
    50,
    attack.executeTaskAt!,
    50
  )
  await processTestTasks([escape, attack], ctx.state)
  expect((await tasks.findById(escape._id))?.status).toBe('ERROR')
  expect(await active()).toMatchObject([{ resources: 50, isReturning: true }])
})
