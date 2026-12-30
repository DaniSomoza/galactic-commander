import { logger } from '../infrastructure/logging/engineLogger'
import { createTask } from '../application/tasks/taskFactory'
import tasks from '../infrastructure/mongodb/repositories/taskRepository'
import Alliance from '../infrastructure/mongodb/models/AllianceModel'
import { Types, connection, mongo } from 'mongoose'
import FLEET_ERRORS from '../domain/errors/fleetErrors'
import type { PublicBattleReport, BattleReference } from '../domain/combat/resolveBattle'
import { openBattleReport } from '../infrastructure/mongodb/repositories/battleReportRepository'
import { text } from 'node:stream/consumers'
import {
  getFleetTestContext,
  addUnitsToPlanet,
  createStartFleetTestTask,
  processTestTasks
} from './helpers/fleetTestHelpers'
import {
  testRaceTroopUnit,
  testRaceSpaceshipUnit,
  testRaceDefenseUnit,
  testRaceProbeUnit
} from './mocks/unitMocks'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import PointModel from '../infrastructure/mongodb/models/PointModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import MessageModel from '../infrastructure/mongodb/models/MessageModel'
import EngineHourModel from '../infrastructure/mongodb/models/EngineHourModel'
import { closeSecondsBefore, saveEngineStats } from '../infrastructure/metrics/engineStats'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'

async function readReport(data: unknown): Promise<PublicBattleReport> {
  const stream = await openBattleReport((data as BattleReference).reportId)
  return JSON.parse(await text(stream!))
}

async function expectConservedUnits(
  playerId: string,
  report: PublicBattleReport,
  username: string,
  initial: number
) {
  const fleets = await FleetModel.find({ playerId, isFinished: false })
  const surface = await PlayerUnitsModel.find({ player: playerId })
  const remaining = [...fleets, ...surface]
    .flatMap((group) => group.units)
    .reduce((sum, entry) => sum + entry.amount, 0)
  const casualties = report.result.stacks
    .filter((stack) => stack.player === username)
    .reduce((sum, stack) => sum + stack.initial - stack.alive, 0)
  expect(remaining + casualties).toBe(initial)
}

test.each([
  ['a probe', false],
  ['an automatic probe', true]
])('one battle includes deployment, defense and %s, even on replay', async (_, isAutomatic) => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const other = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'garrison', email: 'other@example.org' }
  })
  const absent = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'absent', email: 'absent@example.org' }
  })
  await addUnitsToPlanet(absent, toPlanet, [])
  const id = String(player._id)
  toPlanet.ownerId = null
  toPlanet.exploredBy = [id]
  await toPlanet.save()
  await PlayerModel.updateOne(
    { _id: id },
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
  await UnitModel.updateOne({ name: testRaceProbeUnit.name }, { 'stats.speed': 2000 })
  const ship = { unitName: testRaceSpaceshipUnit.name, amount: 1 }
  const troop = { unitName: testRaceTroopUnit.name, amount: 1 }
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [{ ...ship, amount: 2 }, troop, probe])
  await addUnitsToPlanet(other, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 40 }])
  await processTestTasks(
    [
      await createStartFleetTestTask(ctx, [ship, troop], 'COLONIZE_FLEET_TYPE'),
      await createStartFleetTestTask(ctx, [ship], 'DEPLOY_FLEET_TYPE'),
      await createStartFleetTestTask(ctx, [probe])
    ],
    state
  )
  const tasks = await getTaskModel().find({ status: 'PENDING' })
  expect(tasks).toHaveLength(3)
  expect(new Set(tasks.map((t) => t.executeTaskAt)).size).toBe(1)
  await FleetModel.updateOne({ fleetType: 'EXPLORE_FLEET_TYPE' }, { isAutomatic })
  await processTestTasks(tasks, state)
  await processTestTasks(tasks, state)
  const reports = await MessageModel.find({ type: 'BATTLE_REPORT_MESSAGE' })
  expect(reports).toHaveLength(2)
  // two ships, a troop and a probe against 40 defenses
  closeSecondsBefore(Infinity)
  await saveEngineStats()
  const hours = await EngineHourModel.find().lean()
  const fought = hours.flatMap(({ slowest }) => slowest).filter(({ battles }) => battles)
  expect(fought).toMatchObject([{ battles: 1, battlePlayers: 2, battleUnits: 43 }])
  // the log separates the battle from the status and from the fate of each fleet
  const reportId = (reports[0].data as BattleReference).reportId
  const lost = { status: 'PROCESSED', result: { battle: 'DRAW', reportId } }
  const done = await getTaskModel().find({ _id: { $in: tasks.map(({ _id }) => _id) } })
  expect(done.filter(({ result }) => result?.battle)).toMatchObject([lost, lost])
  // the ships are lost, but the troop of the colonizer is alive on the surface
  expect(done.map(({ result }) => result?.fate).sort()).toEqual(['DESTROYED', 'LANDED', undefined])
  expect(done.find(({ result }) => result?.fate === 'LANDED')).toMatchObject({
    result: { losses: [ship], landed: [troop] }
  })
  expect(done.find(({ result }) => !result?.battle)).toMatchObject({
    status: 'PROCESSED',
    result: { outcome: 'EXPLORED' }
  })
  expect(reports[0].data).toEqual(reports[1].data)
  const report = await readReport(reports[0].data)
  await expectConservedUnits(id, report, player.user.username, 4)
  expect(report.result.rounds[0].volleys).toMatchObject([{ firing: 40, kills: 2, survivors: 0 }])
  expect(report).toMatchObject({
    observers: [{ player: player.user.username, probe: probe.unitName }],
    claims: [],
    result: { winner: null, reason: 'limit' }
  })
  expect(await PointModel.find({ type: 'Battle', playerId: String(other._id) })).toMatchObject([
    { points: 2 * testRaceSpaceshipUnit.resourceCost }
  ])
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ ownerId: null })
  expect(await FleetModel.countDocuments({ isFinished: false })).toBe(1)
  expect(await PlayerUnitsModel.findOne({ planet: toPlanet._id, player: id })).toMatchObject({
    units: [{ amount: 1 }]
  })
  // the planet is neutral and ordinary
  expect(await MessageModel.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(
    isAutomatic ? 0 : 1
  )
})

test('rollback preserves the fleet and only surviving ships return after the landing party dies', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const other = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'defender', email: 'defender@example.org' }
  })
  toPlanet.ownerId = null
  toPlanet.exploredBy = [String(player._id)]
  await toPlanet.save()
  await UnitModel.updateOne({ name: testRaceDefenseUnit.name }, { subtype: 'GROUND_DEFENSE' })
  const manifest = [
    { unitName: testRaceSpaceshipUnit.name, amount: 1 },
    { unitName: testRaceTroopUnit.name, amount: 1 }
  ]
  await addUnitsToPlanet(player, fromPlanet, manifest)
  await addUnitsToPlanet(other, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 1 }])
  await processTestTasks(
    [await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE')],
    state
  )
  const tasks = await getTaskModel().find({ status: 'PENDING' })
  const reports = connection.collection('battlereports')
  const rounds = connection.collection('battlerounds')
  const initialReports = await reports.countDocuments()
  const initialRounds = await rounds.countDocuments()
  closeSecondsBefore(Infinity)
  await saveEngineStats()
  await EngineHourModel.deleteMany({})
  const errors = jest.spyOn(logger, 'error')
  const info = jest.spyOn(logger, 'info')
  const failure = new Error('private@example.org')
  const spy = jest.spyOn(MessageModel.prototype, 'save').mockRejectedValueOnce(failure)
  try {
    await expect(processTestTasks(tasks, state)).rejects.toThrow(failure)
    expect(errors).toHaveBeenCalledTimes(1)
    expect(errors).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'task_failed',
        stage: 'arrival_batch',
        taskId: String(tasks[0]._id),
        correlationId: tasks[0].correlationId,
        simulationSecond: tasks[0].executeTaskAt,
        attempts: 1
      })
    )
    expect(JSON.stringify(errors.mock.calls)).not.toMatch(/private@|fleetId|resources/)
    expect(info).not.toHaveBeenCalled()
  } finally {
    spy.mockRestore()
    errors.mockRestore()
    info.mockRestore()
  }
  expect(await reports.countDocuments()).toBe(initialReports)
  expect(await rounds.countDocuments()).toBe(initialRounds)
  const original = await FleetModel.findOne({ taskId: String(tasks[0]._id) }).orFail()
  expect(original.isFinished).toBe(false)
  expect(original.units).toHaveLength(2)
  expect(await getTaskModel().findById(tasks[0]._id)).toMatchObject({
    status: 'PENDING',
    data: { fleetId: String(original._id) }
  })
  expect(await FleetModel.countDocuments({ isReturning: true })).toBe(0)
  expect(await FleetModel.countDocuments({ isFinished: false })).toBe(1)
  expect(await MessageModel.countDocuments()).toBe(0)
  expect(await PointModel.countDocuments({ type: 'Battle', playerId: String(other._id) })).toBe(0)
  expect(await getTaskModel().countDocuments({ status: 'PENDING' })).toBe(1)
  // the next attempt needs a second transaction
  const conflict = new mongo.MongoServerError({ message: 'write conflict' })
  conflict.addErrorLabel('TransientTransactionError')
  const save = jest.spyOn(MessageModel.prototype, 'save').mockRejectedValueOnce(conflict)
  await processTestTasks(tasks, state)
  save.mockRestore()
  // the battle was resolved three times and only one was confirmed
  closeSecondsBefore(Infinity)
  await saveEngineStats()
  const [{ seconds, slowest }] = await EngineHourModel.find().lean()
  expect(seconds).toBe(1)
  expect(slowest).toMatchObject([
    { tasks: 1, battles: 1, battlePlayers: 2, battleUnits: 3, retries: 1, failures: 1 }
  ])
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ ownerId: null })
  expect(await PointModel.find({ type: 'Battle', playerId: String(other._id) })).toMatchObject([
    { sourceName: testRaceTroopUnit.name, points: testRaceTroopUnit.resourceCost }
  ])
  const back = await FleetModel.findOne({ isFinished: false })
  expect(back).toMatchObject({ isReturning: true, units: [{ amount: 1 }] })
  const returning = await getTaskModel().find({ status: 'PENDING' })
  await processTestTasks(returning, state)
  expect(
    await PlayerUnitsModel.findOne({ planet: fromPlanet._id, player: player._id })
  ).toMatchObject({ units: [{ amount: 1 }] })
})

test('defender losing a perk unit keeps its pre-battle bonuses only in the report', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const unit = await UnitModel.findOneAndUpdate(
    { name: testRaceTroopUnit.name },
    { 'bonus.TROOPS_ATTACK_BONUS': 20 },
    { returnDocument: 'after' }
  ).orFail()
  const other = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'outpost', email: 'outpost@example.org' },
    perks: [
      {
        type: 'Unit',
        sourceId: String(unit._id),
        sourceName: unit.name,
        bonus: { TROOPS_ATTACK_BONUS: 20 }
      }
    ]
  })
  toPlanet.ownerId = null
  toPlanet.exploredBy = [String(player._id)]
  await toPlanet.save()
  const troop = { unitName: unit.name, amount: 1 }
  const manifest = [
    { unitName: testRaceSpaceshipUnit.name, amount: 2 },
    { ...troop, amount: 10 }
  ]
  await addUnitsToPlanet(player, fromPlanet, manifest)
  await addUnitsToPlanet(other, toPlanet, [troop])
  await processTestTasks(
    [await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE')],
    state
  )
  const tasks = await getTaskModel().find({ status: 'PENDING' })
  const departure = await createStartFleetTestTask(
    { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet },
    manifest,
    'DEPLOY_FLEET_TYPE',
    0,
    tasks[0].executeTaskAt!
  )
  fromPlanet.exploredBy = [String(player._id)]
  await fromPlanet.save()
  await processTestTasks([departure, ...tasks], state)
  expect((await PlayerModel.findById(other._id))!.perks).toHaveLength(0)
  expect((await PlanetModel.findById(toPlanet._id))!.ownerId).toBe(String(player._id))
  const report = await MessageModel.findOne({
    type: 'BATTLE_REPORT_MESSAGE',
    playerId: String(other._id)
  }).orFail()
  expect(await readReport(report.data)).toMatchObject({
    claims: [player.user.username],
    result: {
      players: expect.arrayContaining([
        expect.objectContaining({ player: 'outpost', bonuses: [{ TROOPS_ATTACK_BONUS: 20 }] })
      ])
    }
  })
  const outgoing = await FleetModel.findOne({ isFinished: false }).orFail()
  expect(outgoing.units[1].amount).toBeGreaterThanOrEqual(9)
  expect(outgoing.units[1].amount).toBeLessThanOrEqual(10)
})

test('independent garrisons fight on separate sides and destroyed cargo lands exactly once', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  fromPlanet.resources = 900
  await fromPlanet.save()
  toPlanet.resources = 50
  toPlanet.resourceQuality = 0
  toPlanet.ownerId = null
  toPlanet.exploredBy = [String(player._id)]
  await toPlanet.save()
  const ship = { unitName: testRaceSpaceshipUnit.name, amount: 1 }
  const troop = { unitName: testRaceTroopUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [ship, troop])
  const ground = await UnitModel.create({
    ...testRaceDefenseUnit,
    name: 'TEST_GROUND',
    subtype: 'GROUND_DEFENSE'
  })
  const orphans = []
  for (const entry of [
    { unitName: testRaceDefenseUnit.name, amount: 40 },
    { unitName: ground.name, amount: 1 }
  ]) {
    const g = await addUnitsToPlanet(player, toPlanet, [entry])
    const missing = new Types.ObjectId()
    await PlayerUnitsModel.updateOne({ _id: g._id }, { player: missing })
    orphans.push({ id: g._id, missing })
  }
  await processTestTasks(
    [await createStartFleetTestTask(ctx, [ship, troop], 'COLONIZE_FLEET_TYPE', 700)],
    state
  )
  const arrivals = await getTaskModel().find({ status: 'PENDING' })
  expect(arrivals).toHaveLength(1)
  await processTestTasks(arrivals, state)
  await processTestTasks(arrivals, state)
  const reports = await MessageModel.find({ type: 'BATTLE_REPORT_MESSAGE' })
  expect(reports).toHaveLength(1)
  const report = await readReport(reports[0].data)
  await expectConservedUnits(String(player._id), report, player.user.username, 2)
  const { result } = report
  expect(new Set(result.players.map((p) => p.side)).size).toBe(3)
  expect(result.players.filter((p) => p.player.startsWith('NPC #'))).toMatchObject([
    { bonuses: [] },
    { bonuses: [] }
  ])
  expect(
    result.stacks.filter((s) => s.player === player.user.username).every((s) => !s.alive)
  ).toBe(true)
  expect(await FleetModel.findOne({ taskId: String(arrivals[0]._id) })).toMatchObject({
    resources: 0,
    isFinished: true,
    units: []
  })
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ resources: 750, ownerId: null })
  expect(
    await PointModel.countDocuments({
      type: 'Battle',
      playerId: { $in: orphans.map((o) => String(o.missing)) }
    })
  ).toBe(0)
  for (const orphan of orphans) {
    expect(String((await PlayerUnitsModel.findById(orphan.id).orFail()).player)).toBe(
      String(orphan.missing)
    )
  }
  expect(await getTaskModel().countDocuments({ status: 'PENDING' })).toBe(0)
})

test('an orphan can be explored and an impossible probe return cannot roll back a claim', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  toPlanet.ownerId = null
  toPlanet.exploredBy = [String(player._id)]
  await toPlanet.save()
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  const manifest = [
    { unitName: testRaceSpaceshipUnit.name, amount: 1 },
    { unitName: testRaceTroopUnit.name, amount: 1 }
  ]
  await PlayerModel.updateOne(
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
  await UnitModel.updateOne({ name: testRaceProbeUnit.name }, { 'stats.speed': 2000 })
  await addUnitsToPlanet(player, fromPlanet, [...manifest, probe])
  const orphan = await addUnitsToPlanet(player, toPlanet, [probe])
  await PlayerUnitsModel.updateOne({ _id: orphan._id }, { player: new Types.ObjectId() })
  await processTestTasks(
    [
      await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE'),
      await createStartFleetTestTask(ctx, [probe])
    ],
    state
  )
  const arrivals = await getTaskModel().find({ status: 'PENDING' })
  expect(arrivals).toHaveLength(2)
  expect(arrivals[0].executeTaskAt).toBe(arrivals[1].executeTaskAt)
  await FleetModel.updateOne(
    { fleetType: 'EXPLORE_FLEET_TYPE' },
    { duration: Number.MAX_SAFE_INTEGER }
  )
  await processTestTasks(arrivals, state)
  expect((await PlayerUnitsModel.findById(orphan._id).orFail()).units).toHaveLength(0)
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ ownerId: String(player._id) })
  expect(await MessageModel.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(1)
  expect(await MessageModel.findOne({ type: 'FLEET_ERROR_MESSAGE' })).toMatchObject({
    data: { errorDetails: FLEET_ERRORS.RETURN_STRANDED }
  })
  expect(
    (await PlayerUnitsModel.findOne({ planet: toPlanet._id, player: player._id }).orFail()).units
  ).toHaveLength(3)
  expect(await getTaskModel().countDocuments({ status: 'PENDING' })).toBe(0)
})

test('exploration reports visible units from a missing owner', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [probe])
  const orphan = await addUnitsToPlanet(player, toPlanet, [
    { unitName: testRaceTroopUnit.name, amount: 4 }
  ])
  await PlayerUnitsModel.updateOne({ _id: orphan._id }, { player: new Types.ObjectId() })
  await processTestTasks([await createStartFleetTestTask(ctx, [probe])], state)
  await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)
  expect(await MessageModel.findOne({ type: 'EXPLORATION_REPORT_MESSAGE' })).toMatchObject({
    data: { units: [{ username: 'NPC #1', units: [{ amount: 4 }] }] }
  })
})

test.each([false, true])(
  'combat uses membership after same-second kick (kick=%s)',
  async (kick) => {
    const ctx = await getFleetTestContext()
    const { player, toPlanet, fromPlanet, state } = ctx
    const other = await PlayerModel.create({
      ...player.toObject(),
      _id: undefined,
      user: { username: 'ally01', email: 'ally@example.org' }
    })
    const id = String(player._id)
    const alliance = await Alliance.create({
      name: 'Together',
      members: [id, String(other._id)],
      founder: id
    })
    toPlanet.ownerId = null
    toPlanet.exploredBy = [id]
    await toPlanet.save()
    const manifest = [
      { unitName: testRaceSpaceshipUnit.name, amount: 1 },
      { unitName: testRaceTroopUnit.name, amount: 1 }
    ]
    await addUnitsToPlanet(player, fromPlanet, manifest)
    await addUnitsToPlanet(other, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 40 }])
    await processTestTasks(
      [await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE')],
      state
    )
    const arrival = await getTaskModel().findOne({ status: 'PENDING' }).orFail()
    if (kick) {
      const removal = await tasks.saveTask(
        createTask({
          type: 'ALLIANCE_TASK',
          executeTaskAt: arrival.executeTaskAt,
          data: {
            playerId: id,
            command: { action: 'kick', allianceId: String(alliance._id), target: 'ally01' }
          }
        })
      )
      await processTestTasks([arrival, removal], state)
    } else {
      await processTestTasks([arrival], state)
    }
    const message = await MessageModel.findOne({
      type: 'BATTLE_REPORT_MESSAGE',
      playerId: id
    }).orFail()
    const report = await readReport(message.data)
    if (kick) {
      expect(report.result.rounds.length).toBeGreaterThan(0)
      return
    }
    expect(report).toMatchObject({
      claims: [player.user.username],
      result: { winner: '[Together]', rounds: [] }
    })
    expect((await PlanetModel.findById(toPlanet._id))?.ownerId).toBe(id)
  }
)

test.each(['neutral', 'own', 'ally', 'enemy'])(
  'uncontested attack on %s still fights and returns exactly once',
  async (relation) => {
    const ctx = await getFleetTestContext()
    const { player, toPlanet, fromPlanet, state } = ctx
    const id = String(player._id)
    const other = String(new Types.ObjectId())
    const ownerId = relation === 'neutral' ? null : relation === 'own' ? id : other
    if (relation === 'ally') {
      await Alliance.create({
        name: 'Together',
        members: [id, other],
        founder: id
      })
    }
    Object.assign(toPlanet, {
      ownerId,
      exploredBy: [id],
      resources: 1500,
      resourceQuality: 0
    })
    await toPlanet.save()
    const ship = { unitName: testRaceSpaceshipUnit.name, amount: 1 }
    await addUnitsToPlanet(player, fromPlanet, [ship])
    await processTestTasks(
      [await createStartFleetTestTask(ctx, [ship], 'ATTACK_FLEET_TYPE')],
      state
    )
    const pending = () => getTaskModel().find({ status: 'PENDING' })
    const arrivals = await pending()
    await processTestTasks(arrivals, state)
    await processTestTasks(arrivals, state)
    const message = await MessageModel.findOne({ type: 'BATTLE_REPORT_MESSAGE' }).orFail()
    expect(await readReport(message.data)).toMatchObject({
      claims: [],
      result: { reason: 'victory', rounds: [] }
    })
    const loot = relation === 'own' || relation === 'ally' ? 0 : 1000
    expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({
      ownerId,
      resources: 1500 - loot
    })
    const back = await FleetModel.findOne({ isReturning: true }).orFail()
    expect(back.resources).toBe(loot)
    expect(String(back.toPlanet)).toBe(String(fromPlanet._id))
    expect(await pending()).toMatchObject([{ data: { fleetId: String(back._id) } }])
    await processTestTasks(await pending(), state)
    expect(await FleetModel.countDocuments({ isFinished: false })).toBe(0)
    const reports = await MessageModel.find({ type: 'BATTLE_REPORT_MESSAGE' })
    expect(reports).toHaveLength(new Set([id, ownerId].filter(Boolean)).size)
    if (ownerId) {
      expect(reports.find((r) => r.playerId === ownerId)?.data).toMatchObject({
        resourcesLost: loot
      })
    }
    if (ownerId !== id) {
      expect(reports.find((r) => r.playerId === id)?.data).not.toHaveProperty('resourcesLost')
    }
    expect((await readReport(message.data)).result.players).toHaveLength(1)
  }
)

test('allied attack fleets split one balance by cargo capacity', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const other = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'ally01', email: 'ally@example.org' }
  })
  const members = [String(player._id), String(other._id)]
  await Alliance.create({
    name: 'Together',
    members,
    founder: members[0]
  })
  const ownerId = String(new Types.ObjectId())
  Object.assign(toPlanet, { ownerId, exploredBy: members, resources: 100 })
  await toPlanet.save()
  for (const [index, sender] of [player, other].entries()) {
    const ships = [{ unitName: testRaceSpaceshipUnit.name, amount: index + 1 }]
    const home =
      index === 0
        ? fromPlanet
        : await PlanetModel.create({
            ...fromPlanet.toObject(),
            _id: undefined,
            name: 'ally base',
            coordinates: { ...fromPlanet.coordinates, planet: 3 },
            ownerId: members[index]
          })
    await addUnitsToPlanet(sender, home, ships)
    const start = await createStartFleetTestTask(
      { ...ctx, player: sender, fromPlanet: home },
      ships,
      'ATTACK_FLEET_TYPE'
    )
    await processTestTasks([start], state)
  }
  await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)
  const fleets = await FleetModel.find({ isReturning: true })
  expect(fleets.map((f) => f.resources).sort((a, b) => a - b)).toEqual([33, 67])
  const ownerReport = await MessageModel.findOne({
    playerId: ownerId,
    type: 'BATTLE_REPORT_MESSAGE'
  }).orFail()
  expect(ownerReport.data).toMatchObject({ resourcesLost: 100 })
  expect(ownerReport.data).not.toHaveProperty('loot')
  expect(await readReport(ownerReport.data)).not.toHaveProperty('resourcesLost')
  for (const fleet of fleets) {
    const message = await MessageModel.findOne({
      playerId: fleet.playerId,
      type: 'BATTLE_REPORT_MESSAGE'
    }).orFail()
    expect(message.data).not.toHaveProperty('resourcesLost')
    expect(message.data).toMatchObject({
      loot: [
        {
          origin: fleet.playerId === members[0] ? fromPlanet.name : 'ally base',
          resources: fleet.resources
        }
      ]
    })
  }
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(0)
})

test('failed settlement rolls back production and loot for an idle enemy', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const defender = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    planets: { principal: toPlanet, colonies: [toPlanet] },
    user: { username: 'idle01', email: 'idle@example.org' }
  })
  Object.assign(toPlanet, {
    ownerId: String(defender._id),
    exploredBy: [String(player._id)],
    resourceQuality: 100,
    resources: 10.5
  })
  await toPlanet.save()
  const ship = { unitName: testRaceSpaceshipUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [ship])
  await processTestTasks([await createStartFleetTestTask(ctx, [ship], 'ATTACK_FLEET_TYPE')], state)
  const arrival = await getTaskModel().findOne({ status: 'PENDING' }).orFail()
  await PlanetModel.updateOne(
    { _id: toPlanet._id },
    { lastResourceProductionTime: arrival.executeTaskAt! - 3000 }
  )
  const spy = jest
    .spyOn(MessageModel.prototype, 'save')
    .mockRejectedValueOnce(new Error('interrupted'))
  try {
    await expect(processTestTasks([arrival], state)).rejects.toThrow('interrupted')
  } finally {
    spy.mockRestore()
  }
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(10.5)
  expect(await FleetModel.countDocuments({ isReturning: true })).toBe(0)
  await processTestTasks([arrival], state)
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(0.5)
  expect(await FleetModel.findOne({ isReturning: true })).toMatchObject({ resources: 13 })
})

test.each([
  { amount: 1, cargo: 0, loot: 0, stock: 5000 },
  { amount: 3, cargo: 0, loot: 1000, stock: 4000 },
  { amount: 1, cargo: 800, loot: 0, stock: 5800 },
  { amount: 3, cargo: 2400, loot: 0, stock: 6400 }
])(
  'orbital fire adjusts $amount attacking ships carrying $cargo before loot',
  async ({ amount, cargo, loot, stock }) => {
    const ctx = await getFleetTestContext()
    const { player, toPlanet, fromPlanet, state } = ctx
    const defender = await PlayerModel.create({
      ...player.toObject(),
      _id: undefined,
      user: { username: 'guard01', email: 'guard@example.org' }
    })
    Object.assign(toPlanet, {
      ownerId: String(defender._id),
      exploredBy: [String(player._id)],
      resources: 5000
    })
    await toPlanet.save()
    await UnitModel.updateOne(
      { name: testRaceDefenseUnit.name },
      { 'stats.attack': 350, 'stats.health': 1, 'stats.shield': 0 }
    )
    await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 4000 })
    const ships = [{ unitName: testRaceSpaceshipUnit.name, amount }]
    await addUnitsToPlanet(player, fromPlanet, ships)
    await addUnitsToPlanet(defender, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 1 }])
    await processTestTasks(
      [await createStartFleetTestTask(ctx, ships, 'ATTACK_FLEET_TYPE', cargo)],
      state
    )
    await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)
    const back = await FleetModel.findOne({ isReturning: true })
    const reports = await MessageModel.find({
      playerId: String(defender._id),
      type: 'BATTLE_REPORT_MESSAGE'
    })
    expect(reports).toMatchObject([{ data: { resourcesLost: loot } }])
    if (amount === 1) {
      expect(back).toBeNull()
    } else {
      const attack = await getTaskModel().findOne({ 'result.battle': 'WON' })
      expect(attack?.result).toMatchObject({ loot, losses: [{ amount: 2 }] })
      expect(back).toMatchObject({ units: [{ amount: 1 }], resources: 1000 })
    }
    expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(stock)
  }
)

test('attack departure rechecks personal exploration and rejects forged cargo', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const ships = [{ unitName: testRaceSpaceshipUnit.name, amount: 1 }]
  await addUnitsToPlanet(player, fromPlanet, ships)
  const unexplored = await createStartFleetTestTask(ctx, ships, 'ATTACK_FLEET_TYPE')
  await processTestTasks([unexplored], state)
  expect((await getTaskModel().findById(unexplored._id))?.errorCode).toBe('UNEXPLORED_DESTINATION')
  toPlanet.exploredBy = [String(player._id)]
  await toPlanet.save()
  const loaded = await createStartFleetTestTask(ctx, ships, 'ATTACK_FLEET_TYPE', 999999999)
  await processTestTasks([loaded], state)
  expect((await getTaskModel().findById(loaded._id))?.errorCode).toBe('INVALID_RESOURCES')
  expect(await FleetModel.countDocuments()).toBe(0)
})

test('a stalemate returns survivors without touching stock', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, state } = ctx
  const defender = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'other02', email: 'other02@example.org' }
  })
  Object.assign(toPlanet, {
    exploredBy: [String(player._id)],
    resources: 75,
    resourceQuality: 0
  })
  await toPlanet.save()
  await UnitModel.updateOne({ name: testRaceSpaceshipUnit.name }, { 'stats.attack': 0 })
  const ships = [{ unitName: testRaceSpaceshipUnit.name, amount: 1 }]
  await addUnitsToPlanet(player, fromPlanet, ships)
  await addUnitsToPlanet(defender, toPlanet, ships)
  await processTestTasks([await createStartFleetTestTask(ctx, ships, 'ATTACK_FLEET_TYPE')], state)
  await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)
  const message = await MessageModel.findOne({ type: 'BATTLE_REPORT_MESSAGE' }).orFail()
  expect((await readReport(message.data)).result.reason).toBe('stalemate')
  expect(await FleetModel.findOne({ isReturning: true })).toMatchObject({
    resources: 0,
    units: [{ amount: 1 }]
  })
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(75)
})

test.each([false, true])(
  'troops read from the database fire in round one when they land, airborne: %s',
  async (isAirborne) => {
    const ctx = await getFleetTestContext()
    const { player, toPlanet, fromPlanet, state } = ctx
    await UnitModel.updateOne({ name: testRaceTroopUnit.name }, { isAirborne })
    await UnitModel.updateOne({ name: testRaceSpaceshipUnit.name }, { 'stats.health': 1e6 })
    await UnitModel.updateOne(
      { name: testRaceDefenseUnit.name },
      { subtype: 'ORBITAL_DEFENSE', 'stats.health': 1e6 }
    )
    const owner = await PlayerModel.create({
      ...player.toObject(),
      _id: undefined,
      user: { username: 'owner', email: 'owner@example.org' }
    })
    toPlanet.ownerId = String(owner._id)
    toPlanet.exploredBy = [String(player._id)]
    await toPlanet.save()
    const ship = { unitName: testRaceSpaceshipUnit.name, amount: 2 }
    const troop = { unitName: testRaceTroopUnit.name, amount: 10 }
    const defense = { unitName: testRaceDefenseUnit.name, amount: 1 }
    await addUnitsToPlanet(player, fromPlanet, [ship, troop])
    await addUnitsToPlanet(owner, toPlanet, [troop, defense])
    const order = await createStartFleetTestTask(ctx, [ship, troop], 'ATTACK_FLEET_TYPE')
    await processTestTasks([order], state)
    await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)

    const message = await MessageModel.findOne({
      type: 'BATTLE_REPORT_MESSAGE',
      playerId: String(player._id)
    }).orFail()
    const { stacks, rounds } = (await readReport(message.data)).result
    const troopsOf = (username: string) =>
      stacks.findIndex(({ player, unit }) => player === username && unit.role === 'troop')
    const landing = troopsOf(player.user.username)
    const fires = (group: number, turn: number) =>
      rounds
        .find((round) => round.turn === turn)!
        .volleys.some(({ attacker }) => attacker === group)
    expect(stacks[landing].unit.airborne).toBe(isAirborne)
    expect(rounds[0].turn).toBe(0)
    expect(fires(landing, 0)).toBe(false)
    expect(fires(landing, 1)).toBe(isAirborne)
    // the garrison controls the surface, so it always fires
    expect(fires(troopsOf('owner'), 1)).toBe(true)
  }
)
