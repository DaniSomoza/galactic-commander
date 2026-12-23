import FLEET_ERRORS from '../domain/errors/fleetErrors'
import MessageModel from '../infrastructure/mongodb/models/MessageModel'
import RaceModel from '../infrastructure/mongodb/models/RaceModel'
import getBaseFleetSpeed from '../domain/fleets/getBaseFleetSpeed'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import {
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit,
  testRaceDefenseUnit
} from './mocks/unitMocks'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import { Types } from 'mongoose'

const ships = { unitName: testRaceSpaceshipUnit.name, amount: 2 }
const troops = { unitName: testRaceTroopUnit.name, amount: 15 }
const manifest = [ships, troops]
const tasks = getTaskModel()
const fighters = { unitName: testRaceProbeUnit.name, amount: 5 }
async function setup(explored = true, withFighters = false) {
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
    ...(withFighters ? [fighters] : []),
    { unitName: testRaceDefenseUnit.name, amount: 1 }
  ])
  return ctx
}

it('parking frees the slot and a full departure reuses the fleet with all cargo', async () => {
  const ctx = await setup()
  const { universe, player, toPlanet, fromPlanet } = ctx
  const id = String(player._id)
  const start = await createStartFleetTestTask(ctx, manifest, 'DEPLOY_FLEET_TYPE', 1600)
  await processTestTasks([start], universe)
  const [out] = await fleetRepository.findFleetsByPlayerId(id)
  expect(await fleetRepository.countActive(id)).toBe(1)
  const finish = await tasks.findById(out.taskId).orFail()
  await processTestTasks([finish], universe)
  await processTestTasks([finish], universe)
  expect(await fleetRepository.findOrbit(String(toPlanet._id), id)).toMatchObject([
    { resources: 1600, units: [{ amount: 2 }, { amount: 15 }] }
  ])
  expect(await fleetRepository.countActive(id)).toBe(0)
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(50)
  const back = await createStartFleetTestTask(
    { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet },
    manifest,
    'DEPLOY_FLEET_TYPE'
  )
  await processTestTasks([back], universe)
  const [returning] = await fleetRepository.findFleetsByPlayerId(id)
  expect(await fleetRepository.countActive(id)).toBe(1)
  expect(returning._id).toEqual(out._id)
  expect(returning.resources).toBe(1600)
  await processTestTasks([await tasks.findById(returning.taskId).orFail()], universe)
  expect(await fleetRepository.countActive(id)).toBe(0)
  expect((await PlanetModel.findById(fromPlanet._id))?.resources).toBe(
    3000 + (universe.lastProcessedTime - 1000) / 1000
  )
  expect(
    (await playerUnitsRepository.findPlayerUnitsInThePlanet(id, String(fromPlanet._id)))?.units.map(
      (u) => u.amount
    )
  ).toEqual([1, 2, 15])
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

it('creates the first orbit, applies the cargo bonus and keeps foreign units separate', async () => {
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
  expect(await fleetRepository.findOrbit(String(toPlanet._id), String(player._id))).toMatchObject([
    { resources: 2200, units: [{ amount: 2 }, { amount: 15 }] }
  ])
  expect((await PlayerUnitsModel.findById(other._id))!.units[0].amount).toBe(7)
  expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(50)
})

it.each([null, String(new Types.ObjectId())])(
  'cannot load stock from foreign origin %s',
  async (ownerId) => {
    const ctx = await setup()
    const { universe, fromPlanet, toPlanet } = ctx
    toPlanet.ownerId = null
    await toPlanet.save()
    await processTestTasks(
      [await createStartFleetTestTask(ctx, manifest, 'DEPLOY_FLEET_TYPE')],
      universe
    )
    await processTestTasks(await tasks.find({ status: 'PENDING' }), universe)
    const back = await createStartFleetTestTask(
      { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet },
      manifest,
      'DEPLOY_FLEET_TYPE',
      50,
      universe.lastProcessedTime + 5000
    )
    await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId })
    await processTestTasks([back], universe)
    expect((await tasks.findById(back._id))?.errorCode).toBe('INVALID_RESOURCES')
    expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(50)
  }
)

it.each([
  { fleet: [fighters], error: null, duration: 1400000 },
  { fleet: [ships, fighters], error: null, duration: 1400000 },
  { fleet: [ships, fighters], speed: 0, error: 'INVALID_AMOUNT_OF_STAR_FIGHTERS' },
  {
    fleet: [{ ...ships, amount: 1 }, { ...fighters, amount: 2 }, troops],
    error: 'INVALID_AMOUNT_OF_TROOPS'
  },
  { fleet: [ships, { ...fighters, amount: 4 }, troops], error: null }
])(
  'checks carrier berths and troop seats independently for $fleet',
  async ({ fleet, error, speed = 50, duration = 35000 }) => {
    const ctx = await setup(true, true)
    await UnitModel.updateOne({ name: ships.unitName }, { 'stats.starFighterCapacity': 2 })
    // A fighter cannot supply its own berth or carry troops, even with bad catalog data.
    await UnitModel.updateOne(
      { name: fighters.unitName },
      {
        subtype: 'STAR_FIGHTER',
        'stats.speed': speed,
        'stats.starFighterCapacity': 999,
        'stats.troopsCapacity': 999
      }
    )
    const task = await createStartFleetTestTask(ctx, fleet, 'DEPLOY_FLEET_TYPE')
    await processTestTasks([task], ctx.universe)
    const flights = await fleetRepository.findFleetsByPlayerId(ctx.player._id.toString())
    if (error) {
      expect((await tasks.findById(task._id))!.errorCode).toBe(error)
      expect(flights).toHaveLength(0)
    } else {
      expect(flights[0].duration).toBe(duration)
    }
  }
)

it('relaunches mobile fighters from a foreign surface without an orbit or access to stock', async () => {
  const ctx = await setup(true, true)
  const { player, universe, toPlanet, fromPlanet } = ctx
  await UnitModel.updateOne(
    { name: fighters.unitName },
    { subtype: 'STAR_FIGHTER', 'stats.speed': 50 }
  )
  await processTestTasks(
    [await createStartFleetTestTask(ctx, [fighters], 'DEPLOY_FLEET_TYPE')],
    universe
  )
  await processTestTasks(await tasks.find({ status: 'PENDING' }), universe)
  const id = String(player._id)
  expect(await fleetRepository.countActive(id)).toBe(0)
  const back = { ...ctx, fromPlanet: toPlanet, toPlanet: fromPlanet }
  const outbound = await createStartFleetTestTask(
    { ...ctx, toPlanet: fromPlanet },
    [ships],
    'ATTACK_FLEET_TYPE'
  )
  await processTestTasks([outbound], universe)
  const blocked = await createStartFleetTestTask(back, [fighters], 'DEPLOY_FLEET_TYPE')
  await processTestTasks([blocked], universe)
  expect((await tasks.findById(blocked._id))?.errorCode).toBe('NO_FLEET_SLOTS_AVAILABLE')
  await processTestTasks(await tasks.find({ status: 'PENDING' }), universe)
  const invalid = await createStartFleetTestTask(back, [fighters], 'DEPLOY_FLEET_TYPE', 1)
  await processTestTasks([invalid], universe)
  expect((await tasks.findById(invalid._id))?.errorCode).toBe('INVALID_RESOURCES')
  await processTestTasks(
    [await createStartFleetTestTask(back, [fighters], 'DEPLOY_FLEET_TYPE')],
    universe
  )
  expect(await fleetRepository.findFleetsByPlayerId(id)).toMatchObject([
    { duration: 1400000, units: [{ amount: 5 }] }
  ])
  expect(
    (await PlayerUnitsModel.findOne({ planet: toPlanet._id, player: player._id }))?.units
  ).toHaveLength(0)
  expect((await PlanetModel.findById(toPlanet._id))?.resources).toBe(50)
})

it('boards the slowest groups first regardless of selection order', () => {
  const carrier = {
    unit: {
      ...testRaceSpaceshipUnit,
      stats: { ...testRaceSpaceshipUnit.stats, starFighterCapacity: 3 }
    },
    amount: 1
  }
  const group = (speed: number, amount: number) => ({
    unit: {
      ...testRaceProbeUnit,
      subtype: 'STAR_FIGHTER' as const,
      stats: { ...testRaceProbeUnit.stats, speed }
    },
    amount
  })
  const fleet = [group(50, 2), carrier, group(0, 1), group(45, 2)]
  expect(getBaseFleetSpeed(fleet)).toBe(50)
  expect(getBaseFleetSpeed([...fleet].reverse())).toBe(50)
  expect(getBaseFleetSpeed([...fleet, group(0, 1)])).toBe(45)
})

describe('colonization', () => {
  async function depart() {
    const ctx = await setup()
    const { player, toPlanet, universe } = ctx
    toPlanet.ownerId = null
    await toPlanet.save()
    const start = await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE', 1600)
    await processTestTasks([start], universe)
    const [fleet] = await fleetRepository.findFleetsByPlayerId(player._id.toString())
    const finish = (await tasks.findById(fleet.taskId))!
    return { ...ctx, finish, fleet }
  }

  it('rejects ships without troops before deducting units or resources', async () => {
    const ctx = await setup()
    ctx.toPlanet.ownerId = null
    await ctx.toPlanet.save()
    const start = await createStartFleetTestTask(ctx, [ships], 'COLONIZE_FLEET_TYPE', 500)
    await processTestTasks([start], ctx.universe)
    expect((await tasks.findById(start._id))!.errorCode).toBe('COLONIZATION_REQUIRES_TROOPS')
    expect((await PlanetModel.findById(ctx.fromPlanet._id))!.resources).toBe(3000)
    const stationed = await playerUnitsRepository.findPlayerUnitsInThePlanet(
      String(ctx.player._id),
      String(ctx.fromPlanet._id)
    )
    expect(stationed!.units.find(({ unit }) => unit.name === ships.unitName)?.amount).toBe(
      ships.amount
    )
  })
  it('requires exploration by the sender at departure', async () => {
    const ctx = await setup(false)
    const start = await createStartFleetTestTask(ctx, manifest, 'COLONIZE_FLEET_TYPE', 1600)
    await processTestTasks([start], ctx.universe)
    expect((await tasks.findById(start._id))!.errorCode).toBe('UNEXPLORED_DESTINATION')
    expect((await PlanetModel.findById(ctx.fromPlanet._id))!.resources).toBe(3000)
  })
  it('counts the principal and bonus, starts production on arrival and lands only once', async () => {
    const { player, fromPlanet, toPlanet, finish, universe, fleet } = await depart()
    await RaceModel.updateOne({ _id: player.race._id }, { maxPlanetsAllowed: 1 })
    await PlayerModel.updateOne(
      { _id: player._id },
      {
        $push: {
          perks: {
            bonus: { EXTRA_PLANETS_BONUS: 1 },
            sourceId: 'extra',
            sourceName: 'extra',
            type: 'RESEARCH'
          }
        }
      }
    )
    await processTestTasks([finish], universe)
    await processTestTasks([finish], universe)
    const updated = (await PlayerModel.findById(player._id))!
    expect(updated.planets.colonies.map(String)).toEqual([
      String(fromPlanet._id),
      String(toPlanet._id)
    ])
    expect(String(updated.planets.principal)).toBe(String(fromPlanet._id))
    expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({
      ownerId: String(player._id),
      resources: 1650,
      colonizedAt: fleet.arriveAt,
      lastResourceProductionTime: fleet.arriveAt,
      isPrincipal: false
    })
    expect(
      (await playerUnitsRepository.findPlayerUnitsInThePlanet(
        String(player._id),
        String(toPlanet._id)
      ))!.units.map((u) => u.amount)
    ).toEqual([2, 15])
    expect(await fleetRepository.countActive(String(player._id))).toBe(0)
  })
  it('returns the second simultaneous colonizer with PLANET_OCCUPIED', async () => {
    const ctx = await setup()
    const { player, toPlanet, universe } = ctx
    toPlanet.ownerId = null
    await toPlanet.save()
    await PlayerModel.updateOne(
      { _id: player._id },
      {
        $push: {
          perks: {
            bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 },
            sourceId: 'extra',
            sourceName: 'extra',
            type: 'RESEARCH'
          }
        }
      }
    )
    const order = () =>
      createStartFleetTestTask(
        ctx,
        [
          { ...ships, amount: 1 },
          { ...troops, amount: 1 }
        ],
        'COLONIZE_FLEET_TYPE',
        100
      )
    await processTestTasks([await order(), await order()], universe)
    const arrivals = await tasks.find({ status: 'PENDING' })
    expect(arrivals).toHaveLength(2)
    expect(arrivals[0].executeTaskAt).toBe(arrivals[1].executeTaskAt)
    await processTestTasks(arrivals, universe)
    expect((await PlayerModel.findById(player._id))!.planets.colonies).toHaveLength(2)
    expect((await PlanetModel.findById(toPlanet._id))!.resources).toBe(150)
    expect(await fleetRepository.findFleetsByPlayerId(String(player._id))).toMatchObject([
      { isReturning: true, resources: 100, units: [{ amount: 1 }, { amount: 1 }] }
    ])
    expect(await MessageModel.findOne({ type: 'FLEET_ERROR_MESSAGE' })).toMatchObject({
      data: { errorDetails: FLEET_ERRORS.PLANET_OCCUPIED }
    })
  })
  it.each([2000, 1e-12, 0])(
    'balances cargo and troop seats after a carrier loss at return speed %s',
    async (speed) => {
      const { player, toPlanet, universe, finish } = await depart()
      const other = await PlayerModel.create({
        ...player.toObject(),
        _id: undefined,
        user: { username: 'outpost', email: 'outpost@example.org' }
      })
      await addUnitsToPlanet(other, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 1 }])
      await UnitModel.updateOne(
        { name: testRaceDefenseUnit.name },
        { 'stats.attack': 175, 'stats.shield': 0, 'stats.health': 1 }
      )
      await UnitModel.updateOne({ name: ships.unitName }, { 'stats.speed': speed })
      await RaceModel.updateOne({ _id: player.race._id }, { maxPlanetsAllowed: 1 })
      await processTestTasks([finish], universe)
      await processTestTasks([finish], universe)
      const returning = await fleetRepository.findFleetsByPlayerId(String(player._id))
      const landed = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        String(player._id),
        String(toPlanet._id)
      )
      const destination = await PlanetModel.findById(toPlanet._id).orFail()
      if (speed === 2000) {
        expect(returning).toMatchObject([
          { isReturning: true, resources: 1000, units: [{ amount: 1 }, { amount: 10 }] }
        ])
        expect(landed?.units.map((u) => u.amount)).toEqual([5])
        expect(destination.resources).toBe(650)
      } else {
        expect(returning).toMatchObject([
          { isStationed: true, resources: 1000, units: [{ amount: 1 }, { amount: 10 }] }
        ])
        expect(landed?.units.map((u) => u.amount)).toEqual([5])
        expect(destination.resources).toBe(650)
        expect(await MessageModel.findOne({ type: 'FLEET_ERROR_MESSAGE' })).toMatchObject({
          data: {
            errorDetails: FLEET_ERRORS.RETURN_STRANDED,
            units: [{ amount: 1 }, { amount: 10 }]
          }
        })
      }
    }
  )
  it.each(['occupied', 'full'])(
    'returns all cargo and units when the destination becomes %s',
    async (reason) => {
      const { player, fromPlanet, toPlanet, finish, universe } = await depart()
      const ownerId = reason === 'occupied' ? String(new Types.ObjectId()) : null
      await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId })
      if (reason === 'full') {
        await RaceModel.updateOne({ _id: player.race._id }, { maxPlanetsAllowed: 1 })
      }
      await processTestTasks([finish], universe)
      expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({ ownerId, resources: 50 })
      expect((await PlayerModel.findById(player._id))!.planets.colonies).toHaveLength(1)
      expect(
        await MessageModel.countDocuments({
          playerId: String(player._id),
          type: 'FLEET_ERROR_MESSAGE'
        })
      ).toBe(1)
      const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
      expect(back).toMatchObject({ isReturning: true, resources: 1600 })
      const landing = (await tasks.findById(back.taskId))!
      await processTestTasks([landing], universe)
      const garrison = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        String(player._id),
        String(fromPlanet._id)
      )
      expect(garrison!.units.map((u) => u.amount).sort((a, b) => a - b)).toEqual([1, 2, 15])
      expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBeGreaterThanOrEqual(3000)
      expect(await fleetRepository.countActive(String(player._id))).toBe(0)
    }
  )
})
