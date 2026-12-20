import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import { testRaceSpaceshipUnit, testRaceTroopUnit, testRaceDefenseUnit } from './mocks/unitMocks'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import { Types } from 'mongoose'

const ships = { unitName: testRaceSpaceshipUnit.name, amount: 2 }
const troops = { unitName: testRaceTroopUnit.name, amount: 15 }
const manifest = [ships, troops]
const tasks = getTaskModel()
async function setup(explored = true) {
  const ctx = await getFleetTestContext()
  const { player, fromPlanet, toPlanet, universe } = ctx
  const id = player._id.toString()
  fromPlanet.resources = 3000
  fromPlanet.lastResourceProductionTime = universe.lastProcessedTime
  fromPlanet.exploredBy = [id]
  toPlanet.resources = 50
  toPlanet.ownerId = new Types.ObjectId().toString()
  toPlanet.exploredBy = [explored ? id : toPlanet.ownerId]
  await fromPlanet.save()
  await toPlanet.save()
  await addUnitsToPlanet(player, fromPlanet, [
    ...manifest,
    { unitName: testRaceDefenseUnit.name, amount: 1 }
  ])
  return ctx
}

it('deploys to a foreign planet exactly once, merges the garrison and allows departure without foreign cargo', async () => {
  const ctx = await setup()
  const { player, fromPlanet, toPlanet, universe } = ctx
  const id = player._id.toString()
  const stationed = () =>
    playerUnitsRepository.findPlayerUnitsInThePlanet(id, toPlanet._id.toString())
  await addUnitsToPlanet(player, toPlanet, [{ ...ships, amount: 1 }])
  const start = await createStartFleetTestTask(ctx, manifest, 'DEPLOY_FLEET_TYPE', 1600)
  await processTestTasks([start], universe)
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBe(1400)
  expect(
    (await playerUnitsRepository.findPlayerUnitsInThePlanet(id, fromPlanet._id.toString()))!.units
  ).toHaveLength(1)
  const [fleet] = await fleetRepository.findFleetsByPlayerId(id)
  expect(fleet.resources).toBe(1600)
  const finish = (await tasks.findById(fleet.taskId))!
  await processTestTasks([finish], universe)
  await processTestTasks([finish], universe)
  expect((await stationed())!.units.map((u) => u.amount)).toEqual([3, 15])
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({
    resources: 1650,
    ownerId: toPlanet.ownerId
  })
  expect(await fleetRepository.countActive(id)).toBe(0)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
  const reverse = { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet }
  const theft = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE', 1)
  await processTestTasks([theft], universe)
  expect((await tasks.findById(theft._id))!.errorCode).toBe('INVALID_RESOURCES')
  const leave = await createStartFleetTestTask(reverse, manifest, 'DEPLOY_FLEET_TYPE')
  await processTestTasks([leave], universe)
  expect((await tasks.findById(leave._id))!.status).toBe('PROCESSED')
  expect((await stationed())!.units.map((u) => u.amount)).toEqual([1])
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(1650)
})

it.each([
  { explored: false, units: manifest, resources: 0, code: 'UNEXPLORED_DESTINATION' },
  { explored: true, units: manifest, resources: 2001, code: 'INVALID_FLEET_RESOURCES_CAPACITY' },
  { explored: true, units: manifest, resources: 3001, code: 'INVALID_RESOURCES' },
  {
    explored: true,
    units: [{ ...ships, amount: 1 }, troops],
    resources: 0,
    code: 'INVALID_AMOUNT_OF_TROOPS'
  },
  { explored: true, units: [troops], resources: 0, code: 'INVALID_UNITS_IN_THE_PLANET' },
  {
    explored: true,
    units: [ships, { unitName: testRaceDefenseUnit.name, amount: 1 }],
    resources: 0,
    code: 'INVALID_UNITS_IN_THE_PLANET'
  }
])('rejects $code before departure', async ({ explored, units, resources, code }) => {
  const ctx = await setup(explored)
  const start = await createStartFleetTestTask(ctx, units, 'DEPLOY_FLEET_TYPE', resources)
  await processTestTasks([start], ctx.universe)
  expect((await tasks.findById(start._id))!.errorCode).toBe(code)
  expect((await PlanetModel.findById(ctx.fromPlanet._id))!.resources).toBe(3000)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
})

it('creates the first garrison, applies the cargo bonus and keeps foreign units separate', async () => {
  const ctx = await setup()
  const { player, toPlanet, universe } = ctx
  await PlayerModel.updateOne(
    { _id: player._id },
    {
      $push: {
        perks: {
          type: 'Research',
          sourceName: 'cargo',
          sourceId: 'cargo',
          bonus: { FLEET_CARGO_BONUS: 10 }
        }
      }
    }
  )
  const other = await new PlayerUnitsModel({
    planet: toPlanet._id,
    player: toPlanet.ownerId,
    units: [{ unit: (await UnitModel.findOne({ name: ships.unitName }))!._id, amount: 7 }]
  }).save()
  const start = await createStartFleetTestTask(
    ctx,
    manifest,
    'DEPLOY_FLEET_TYPE',
    2200,
    universe.lastProcessedTime + 5000
  )
  await processTestTasks([start], universe)
  const finish = (await tasks.findOne({ parentTaskId: start._id.toString() }))!
  expect(finish).toBeTruthy()
  await processTestTasks([finish], universe)
  const stationed = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    toPlanet._id.toString()
  )
  expect(stationed!.units.map(({ amount }) => amount)).toEqual([2, 15])
  expect((await PlayerUnitsModel.findById(other._id))!.units[0].amount).toBe(7)
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(2250)
})
