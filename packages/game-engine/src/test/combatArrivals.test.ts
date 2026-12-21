import { replayImpacts, type BattleReport } from '../domain/combat/resolveBattle'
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
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'

test('one battle includes deployment, passive defense and a probe, even on replay', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, universe } = ctx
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
    universe
  )
  const tasks = await getTaskModel().find({ status: 'PENDING' })
  expect(tasks).toHaveLength(3)
  expect(new Set(tasks.map((t) => t.executeTaskAt)).size).toBe(1)
  await processTestTasks(tasks, universe)
  await processTestTasks(tasks, universe)
  const reports = await MessageModel.find({ type: 'BATTLE_REPORT_MESSAGE' })
  expect(reports).toHaveLength(2)
  expect(reports[0].data).toEqual(reports[1].data)
  const report = reports[0].data as BattleReport
  expect(replayImpacts(report.result, 0, 1)).toMatchObject([{ firing: 40, kills: 2, survivors: 0 }])
  expect(reports[0].data).toMatchObject({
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
  expect(await MessageModel.countDocuments({ type: 'EXPLORATION_REPORT_MESSAGE' })).toBe(1)
})

test('rollback preserves the fleet and only surviving ships return after the landing party dies', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, universe } = ctx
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
    universe
  )
  const tasks = await getTaskModel().find({ status: 'PENDING' })
  const spy = jest
    .spyOn(MessageModel.prototype, 'save')
    .mockRejectedValueOnce(new Error('interrupted'))
  await expect(processTestTasks(tasks, universe)).rejects.toThrow('interrupted')
  spy.mockRestore()
  expect(await FleetModel.countDocuments({ isFinished: false })).toBe(1)
  expect(await MessageModel.countDocuments()).toBe(0)
  expect(await PointModel.countDocuments({ type: 'Battle', playerId: String(other._id) })).toBe(0)
  expect(await getTaskModel().countDocuments({ status: 'PENDING' })).toBe(1)
  await processTestTasks(tasks, universe)
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ ownerId: null })
  expect(await PointModel.find({ type: 'Battle', playerId: String(other._id) })).toMatchObject([
    { sourceName: testRaceTroopUnit.name, points: testRaceTroopUnit.resourceCost }
  ])
  const back = await FleetModel.findOne({ isFinished: false })
  expect(back).toMatchObject({ isReturning: true, units: [{ amount: 1 }] })
  const returning = await getTaskModel().find({ status: 'PENDING' })
  await processTestTasks(returning, universe)
  expect(
    await PlayerUnitsModel.findOne({ planet: fromPlanet._id, player: player._id })
  ).toMatchObject({ units: [{ amount: 1 }] })
})

test('defender losing a perk unit keeps its pre-battle bonuses only in the report', async () => {
  const ctx = await getFleetTestContext()
  const { player, toPlanet, fromPlanet, universe } = ctx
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
    universe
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
  await processTestTasks([departure, ...tasks], universe)
  expect((await PlayerModel.findById(other._id))!.perks).toHaveLength(0)
  expect((await PlanetModel.findById(toPlanet._id))!.ownerId).toBe(String(player._id))
  const report = await MessageModel.findOne({
    type: 'BATTLE_REPORT_MESSAGE',
    playerId: String(other._id)
  }).orFail()
  expect(report.data).toMatchObject({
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
