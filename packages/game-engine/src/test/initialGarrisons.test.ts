import processTasks from '../application/engine/processTasks'
import { createTask } from '../application/tasks/taskFactory'
import createInitialGarrisons from '../application/universe/createInitialGarrisons'
import independentUnits, {
  independentFighters,
  independentTroops
} from '../assets/units/independent/independentUnits'
import races from '../assets/races/races'
import generateGarrison from '../domain/planets/generateGarrison'
import { NEW_PLAYER_TASK_TYPE } from '../domain/types/ITask'
import { IUnit } from '../domain/types/IUnit'
import { logger } from '../infrastructure/logging/engineLogger'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import { FleetTypes } from '../domain/types/IFleet'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import { testRaceProbeUnit, testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const total = (units: { unitName: string; amount: number }[], types: IUnit[]) =>
  units.reduce(
    (sum, { unitName, amount }) => sum + (types.some(({ name }) => name === unitName) ? amount : 0),
    0
  )

afterEach(() => jest.restoreAllMocks())

describe('generateGarrison', () => {
  it('leaves the planets below 50% empty', () => {
    expect(generateGarrison(10)).toEqual([])
    expect(generateGarrison(49)).toEqual([])
    expect(generateGarrison(50)).not.toEqual([])
  })

  it.each([
    [50, 30, 30],
    [60, 64, 34],
    [75, 115, 40],
    [100, 200, 50],
    // more quality is only more production
    [200, 200, 50],
    [1_000, 200, 50]
  ])('has at quality %i up to %i troops and %i fighters', (quality, maxTroops, maxFighters) => {
    for (let i = 0; i < 300; i++) {
      const units = generateGarrison(quality)
      const troops = total(units, independentTroops)
      const fighters = total(units, independentFighters)
      expect(troops).toBeGreaterThanOrEqual(30)
      expect(troops).toBeLessThanOrEqual(maxTroops)
      expect(fighters).toBeGreaterThanOrEqual(30)
      expect(fighters).toBeLessThanOrEqual(maxFighters)
      expect(units.every(({ amount }) => Number.isInteger(amount) && amount > 0)).toBe(true)
    }
    // the limits are possible
    jest.spyOn(Math, 'random').mockReturnValue(0.999999)
    expect(total(generateGarrison(quality), independentTroops)).toBe(maxTroops)
    expect(total(generateGarrison(quality), independentFighters)).toBe(maxFighters)
    jest.spyOn(Math, 'random').mockReturnValue(0)
    expect(total(generateGarrison(quality), independentTroops)).toBe(30)
    expect(total(generateGarrison(quality), independentFighters)).toBe(30)
  })
})

it('does not give the independent units to any race', () => {
  const raceNames: (string | undefined)[] = races.map(({ name }) => name)
  expect(independentTroops).toHaveLength(3)
  expect(independentFighters).toHaveLength(2)
  for (const { raceName } of independentUnits) {
    expect(raceNames).not.toContain(raceName)
  }
})

// The colony of the tests is a neutral planet with an initial garrison.
async function setup(resourceQuality = 100) {
  await Unit.insertMany(independentUnits)
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet } = context
  await Planet.updateMany({}, { resourceQuality: 10 })
  await Planet.updateOne(
    { _id: toPlanet._id },
    { resourceQuality, exploredBy: [String(player._id)] }
  )
  await Race.updateMany({}, { maxPlanetsAllowed: 5 })
  await createInitialGarrisons()
  return { ...context, player, fromPlanet, target: toPlanet }
}
type Context = Awaited<ReturnType<typeof setup>>

const garrisonOf = ({ target }: Context) =>
  Surface.findOne({ planet: target._id, player: null }).populate('units.unit')

async function send(
  context: Context,
  units: { unitName: string; amount: number }[],
  fleetType: FleetTypes
) {
  const { player, fromPlanet, state } = context
  await addUnitsToPlanet(player, fromPlanet, units)
  const start = await createStartFleetTestTask(context, units, fleetType)
  await processTestTasks([start], state)
  expect((await getTaskModel().findById(start._id))!.errorCode).toBeNull()
  const arrivals = await getTaskModel().find({ status: 'PENDING' })
  await processTestTasks(arrivals, state)
}
const strongFleet = [
  { unitName: testRaceSpaceshipUnit.name, amount: 5 },
  { unitName: testRaceTroopUnit.name, amount: 50 }
]
const makeInvincible = () =>
  Unit.updateMany(
    { name: { $in: strongFleet.map(({ unitName }) => unitName) } },
    { 'stats.health': 1e6, 'stats.attack': 1e6 }
  )

describe('createInitialGarrisons', () => {
  it('creates one garrison without a player on each planet of at least 50%', async () => {
    const context = await setup()
    const garrisons = await Surface.find({}).lean()
    expect(garrisons).toHaveLength(1)
    expect(garrisons[0].player).toBeNull()
    expect(String(garrisons[0].planet)).toBe(String(context.target._id))
    expect(garrisons[0].stationedAt).toBeGreaterThan(0)
    const garrison = await garrisonOf(context)
    expect(garrison!.units.every(({ unit }) => !!unit.name)).toBe(true)
  })

  it('creates nothing on the planets below 50%', async () => {
    await setup(49)
    expect(await Surface.countDocuments({})).toBe(0)
  })
})

it('removes the garrison of the planet given to a new player, and only that one', async () => {
  const context = await setup()
  const { target, state } = context
  await Planet.updateMany({ _id: { $ne: target._id } }, { isExplored: true })
  const other = await Planet.findOne({ _id: { $ne: target._id } }).orFail()
  await Surface.create({ player: null, planet: other._id, units: [] })
  const race = await Race.findOne().orFail()
  const order = await getTaskModel().create(
    createTask({
      type: NEW_PLAYER_TASK_TYPE,
      data: { username: 'newcomer', email: 'new@example.org', raceId: String(race._id) }
    })
  )
  await processTasks([order] as ITaskDocument[], state)

  const newcomer = await Player.findOne({ 'user.username': 'newcomer' }).orFail()
  expect(String(newcomer.planets.principal)).toBe(String(target._id))
  expect(await garrisonOf(context)).toBeNull()
  expect(await Surface.countDocuments({ planet: other._id, player: null })).toBe(1)
})

it('appears in the exploration reports as an independent garrison', async () => {
  const context = await setup()
  await send(context, [{ unitName: testRaceProbeUnit.name, amount: 1 }], 'EXPLORE_FLEET_TYPE')
  const garrison = await garrisonOf(context)
  const report = await Message.findOne({ type: 'EXPLORATION_REPORT_MESSAGE' }).orFail()
  expect(report.data).toMatchObject({
    units: [
      {
        username: 'NPC #1',
        raceName: 'INDEPENDENT_GARRISON',
        units: garrison!.units.map(({ unit, amount }) => ({ unit: { name: unit.name }, amount }))
      }
    ]
  })
})

it('only its fighters can be captured, and they use energy', () => {
  for (const { isCapturable, energyCost } of independentFighters) {
    expect(isCapturable).toBe(true)
    expect(energyCost).toBeGreaterThan(0)
  }
  expect(independentTroops.some(({ isCapturable }) => isCapturable)).toBe(false)
})

describe('on a neutral planet', () => {
  it('defeats a weak colonization', async () => {
    const context = await setup()
    const weak = strongFleet.map((entry) => ({ ...entry, amount: 1 }))
    await send(context, weak, 'COLONIZE_FLEET_TYPE')
    expect((await Planet.findById(context.target._id))!.ownerId).toBeNull()
    expect((await garrisonOf(context))!.units.length).toBeGreaterThan(0)
    expect(await Fleet.countDocuments({ isFinished: false })).toBe(0)
  })

  it('must be destroyed to colonize the planet', async () => {
    const warn = jest.spyOn(logger, 'warn')
    const context = await setup()
    await makeInvincible()
    await send(context, strongFleet, 'COLONIZE_FLEET_TYPE')
    const playerId = String(context.player._id)
    expect((await Planet.findById(context.target._id))!.ownerId).toBe(playerId)
    expect((await garrisonOf(context))!.units).toHaveLength(0)
    expect(await Message.countDocuments({ type: 'BATTLE_REPORT_MESSAGE', playerId })).toBe(1)
    // it is not an incident, unlike the units of a missing player
    expect(warn).not.toHaveBeenCalled()
  })

  it('loses its fighters to a player with the capture bonus', async () => {
    const context = await setup()
    await makeInvincible()
    await Player.updateOne(
      { _id: context.player._id },
      {
        perks: [
          { type: 'Race', sourceName: 'race', sourceId: 'race', bonus: { FLEET_CAPTURE_BONUS: 20 } }
        ]
      }
    )
    const units = await Unit.find({ name: independentUnits.map(({ name }) => name) })
    await Surface.updateOne(
      { planet: context.target._id, player: null },
      { units: units.map(({ _id }) => ({ unit: _id, amount: 24 })) }
    )
    await send(context, strongFleet, 'COLONIZE_FLEET_TYPE')

    const surface = await Surface.findOne({
      planet: context.target._id,
      player: context.player._id
    }).populate<{ units: { unit: IUnit; amount: number }[] }>('units.unit')
    const captured = surface!.units
      .filter(({ unit }) => independentUnits.some(({ name }) => name === unit.name))
      .map(({ unit, amount }) => [unit.name, amount])
    expect(new Map(captured as [string, number][])).toEqual(
      new Map(independentFighters.map(({ name }) => [name, 4]))
    )
  })

  it('must be destroyed to conquer the planet', async () => {
    const context = await setup()
    await makeInvincible()
    await send(context, strongFleet, 'CONQUEST_FLEET_TYPE')
    // arriving does not cause a battle
    expect((await garrisonOf(context))!.units.length).toBeGreaterThan(0)
    expect((await Planet.findById(context.target._id))!.conquests).toHaveLength(1)

    await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), context.state)
    expect((await garrisonOf(context))!.units).toHaveLength(0)
    expect((await Planet.findById(context.target._id))!.ownerId).toBe(String(context.player._id))
  })
})
