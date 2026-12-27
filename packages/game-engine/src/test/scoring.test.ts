import processTasks from '../application/engine/processTasks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'
import createStartResearchTask from '../application/tasks/factories/createStartResearchTask'
import independentUnits, { independentTroops } from '../assets/units/independent/independentUnits'
import calculateResearchResourceCost from '../domain/resources/calculateResearchResourceCost'
import AllianceModel from '../infrastructure/mongodb/models/AllianceModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import PointModel from '../infrastructure/mongodb/models/PointModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import rankingRepository from '../infrastructure/mongodb/repositories/rankingRepository'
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

// Review of the points of the ranking. Cancelled works are in cancelWork.test.ts, and the kills of
// each player inside a battle in combat.test.ts.

const tasks = getTaskModel()

beforeEach(() => PointModel.deleteMany({}))

async function setup() {
  const context = await getFleetTestContext()
  await PlanetModel.updateOne({ _id: context.fromPlanet._id }, { resources: 1e9 })
  return { ...context, playerId: String(context.player._id) }
}

const scoreOf = async (name: string) =>
  (await rankingRepository.getRanking()).find(({ username }) => username === name)!.points

const pendingTasks = () => tasks.find({ status: 'PENDING' })

// Processes the pending tasks twice: the engine can receive a task again after a failure.
async function finish(second: number) {
  const pending = await pendingTasks()
  expect(pending).toHaveLength(1)
  await processTasks(pending, { lastProcessedTime: second })
  await processTasks(pending, { lastProcessedTime: second })
}

it('gives the cost of each finished level of a research, only once', async () => {
  const { player, playerId, state } = await setup()
  const [research] = player.race.researches
  const second = state.lastProcessedTime
  let expected = 0
  for (const level of [1, 2]) {
    const order = createStartResearchTask(playerId, String(research._id))
    await processTasks([await tasks.create(order)], { lastProcessedTime: second })
    // nothing while it is active
    expect((await scoreOf(player.user.username)).total).toBe(expected)
    await finish(second)
    expected += calculateResearchResourceCost(research, level - 1)
    expect(await scoreOf(player.user.username)).toEqual({
      total: expected,
      researches: expected,
      units: 0,
      battles: 0
    })
  }
})

it('gives the cost of the whole build, only once, and keeps it when the units are lost', async () => {
  const { player, playerId, fromPlanet, state } = await setup()
  const unit = (await UnitModel.findOne({ name: testRaceProbeUnit.name }))!
  const order = (amount: number) =>
    createStartBuildUnitsTask(playerId, String(fromPlanet._id), String(unit._id), amount)
  await processTasks([await tasks.create(order(3))], state)
  await finish(state.lastProcessedTime)
  const points = { total: 3 * unit.resourceCost, units: 3 * unit.resourceCost }
  expect(await scoreOf(player.user.username)).toEqual({ ...points, researches: 0, battles: 0 })

  await PlayerUnitsModel.deleteMany({})
  expect(await scoreOf(player.user.username)).toMatchObject(points)

  // a rejected build gives nothing
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 0, resourceQuality: 0 })
  const rejected = await tasks.create(order(3))
  await processTasks([rejected], state)
  expect((await tasks.findById(rejected._id))!.status).toBe('ERROR')
  expect(await pendingTasks()).toHaveLength(0)
  expect(await scoreOf(player.user.username)).toMatchObject(points)
})

it('gives each member of an alliance only the value of the units it destroys', async () => {
  const context = await setup()
  const { player, playerId, toPlanet, fromPlanet, state } = context
  const createPlayer = (username: string) =>
    PlayerModel.create({
      ...player.toObject(),
      _id: undefined,
      user: { username, email: `${username}@example.org` }
    })
  const [armed, unarmed] = [await createPlayer('armed'), await createPlayer('unarmed')]
  await AllianceModel.create({
    name: 'Orion',
    founder: String(armed._id),
    members: [String(armed._id), String(unarmed._id)]
  })
  await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId: null, exploredBy: [playerId] })
  await UnitModel.updateOne({ name: testRaceDefenseUnit.name }, { 'stats.attack': 1e6 })
  await UnitModel.updateOne({ name: testRaceTroopUnit.name }, { 'stats.attack': 0 })
  await addUnitsToPlanet(armed, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 40 }])
  await addUnitsToPlanet(unarmed, toPlanet, [{ unitName: testRaceTroopUnit.name, amount: 5 }])
  const ships = [{ unitName: testRaceSpaceshipUnit.name, amount: 2 }]
  await addUnitsToPlanet(player, fromPlanet, ships)
  await processTestTasks(
    [await createStartFleetTestTask(context, ships, 'ATTACK_FLEET_TYPE')],
    state
  )
  const arrival = await pendingTasks()
  await processTestTasks(arrival, state)
  await processTestTasks(arrival, state)

  const value = 2 * testRaceSpaceshipUnit.resourceCost
  expect(await scoreOf('armed')).toEqual({ total: value, battles: value, researches: 0, units: 0 })
  expect((await scoreOf('unarmed')).total).toBe(0)
})

it('gives no points to a neutral garrison, and the normal ones to who destroys it', async () => {
  await UnitModel.insertMany(independentUnits)
  const context = await setup()
  const { player, playerId, toPlanet, fromPlanet, state } = context
  await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId: null, exploredBy: [playerId] })
  const [{ name, resourceCost }] = independentTroops
  const guard = (await UnitModel.findOne({ name }))!
  await PlayerUnitsModel.create({
    player: null,
    planet: toPlanet,
    units: [{ unit: guard, amount: 4 }]
  })
  await UnitModel.updateOne({ name }, { 'stats.attack': 1e6 })
  await UnitModel.updateMany(
    { name: { $in: [testRaceTroopUnit.name, testRaceSpaceshipUnit.name] } },
    { 'stats.attack': 1e6 }
  )
  const units = [
    { unitName: testRaceSpaceshipUnit.name, amount: 5 },
    { unitName: testRaceTroopUnit.name, amount: 50 }
  ]
  await addUnitsToPlanet(player, fromPlanet, units)
  await processTestTasks(
    [await createStartFleetTestTask(context, units, 'ATTACK_FLEET_TYPE')],
    state
  )
  await processTestTasks(await pendingTasks(), state)

  expect(await scoreOf(player.user.username)).toMatchObject({ battles: 4 * resourceCost })
  // the troops that the garrison destroyed are not points of anybody
  expect(await PointModel.distinct('playerId')).toEqual([playerId])
})
