import processTasks from '../application/engine/processTasks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'
import { createTask } from '../application/tasks/taskFactory'
import createInitialGarrisons from '../application/universe/createInitialGarrisons'
import linkSpecialPlanetUnits from '../application/universe/linkSpecialPlanetUnits'
import specialPlanets from '../assets/planets/specialPlanets'
import races from '../assets/races/races'
import { arrakisUnits } from '../assets/units/specials/specialUnits'
import independentUnits from '../assets/units/independent/independentUnits'
import generatePlanets from '../domain/planets/generatePlanets'
import placeSpecialPlanets from '../domain/planets/placeSpecialPlanets'
import { FleetTypes } from '../domain/types/IFleet'
import { ABANDON_PLANET_TASK_TYPE } from '../domain/types/ITask'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import { addUnitsToPlanet, getFleetTestContext } from './helpers/fleetTestHelpers'
import { testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const [fremen, hero, sandworm] = arrakisUnits
const tasks = getTaskModel()
const some = ({ name }: { name: string }, amount = 1) => ({ unitName: name, amount })
type Units = ReturnType<typeof some>[]

afterEach(() => jest.restoreAllMocks())

describe('placeSpecialPlanets', () => {
  it('turns one random planet into Arrakis and leaves the others as they were', () => {
    const planets = generatePlanets()
    const placed = placeSpecialPlanets(planets, specialPlanets)
    expect(placed).toHaveLength(planets.length)
    const special = placed.filter(({ isSpecial }) => isSpecial)
    expect(special).toHaveLength(1)
    const index = placed.indexOf(special[0])
    expect(special[0]).toMatchObject({
      name: 'PLANET_ARRAKIS_NAME',
      description: 'PLANET_ARRAKIS_DESCRIPTION',
      imgUrl: '/planets/special/arrakis.jpeg',
      coordinates: planets[index].coordinates,
      ownerId: null,
      isPrincipal: false,
      resourceQuality: 100
    })
    expect(special[0].resources).toBeGreaterThanOrEqual(100)
    expect(special[0].resources).toBeLessThanOrEqual(10_000)
    expect(placed.filter((_planet, i) => i !== index)).toEqual(
      planets.filter((_planet, i) => i !== index)
    )
  })

  it('can use any planet and never the same one twice', () => {
    const planets = generatePlanets().slice(0, 3)
    const three = ['a', 'b', 'c'].map((name) => ({ ...specialPlanets[0], name }))
    for (const random of [0, 0.5, 0.999999]) {
      jest.spyOn(Math, 'random').mockReturnValue(random)
      const names = placeSpecialPlanets(planets, three).map(({ name }) => name)
      expect(names.sort()).toEqual(['a', 'b', 'c'])
    }
  })
})

describe('the content of the special planets', () => {
  const units = specialPlanets.flatMap((planet) => planet.units)

  it('has special units that need no race or researches', () => {
    for (const unit of units) {
      expect(unit).toMatchObject({ isSpecial: true, requirements: { researches: [] } })
      expect(unit.raceName).toBeUndefined()
    }
  })

  // A lost hero ship would also change what fits in its fleet: see removePlanetHeroes.
  it('only has heroes that are troops', () => {
    for (const { type } of units.filter(({ isHero }) => isHero)) {
      expect(type).toBe('TROOP')
    }
  })

  it('has better fighters than any race', () => {
    const others = races.flatMap((race) => race.units).filter((unit) => unit.type === 'TROOP')
    for (const unit of [fremen, hero]) {
      const rivals = others.filter(({ isHero }) => isHero === unit.isHero)
      for (const { stats } of rivals) {
        expect(unit.stats.attack).toBeGreaterThan(stats.attack)
        expect(unit.stats.health).toBeGreaterThan(stats.health)
        // some races have more shield than health, and both absorb the same damage
        expect(unit.stats.health + unit.stats.shield).toBeGreaterThan(stats.health + stats.shield)
      }
    }
  })
})

// The player of the test context also owns Arrakis. The rival has a colony of its own.
async function setup() {
  await Unit.insertMany([...arrakisUnits, ...independentUnits])
  const context = await getFleetTestContext()
  const { player, fromPlanet: home, toPlanet: arrakis, state } = context
  const playerId = String(player._id)
  const [{ name, description }] = specialPlanets
  await Planet.updateOne({ _id: arrakis._id }, { name, description, isSpecial: true })
  await linkSpecialPlanetUnits()

  const perk = { type: 'Race', sourceName: 'race', sourceId: 'race' }
  await Player.updateOne(
    { _id: playerId },
    {
      $addToSet: { 'planets.colonies': arrakis._id },
      $push: { perks: { ...perk, bonus: { MAX_FLEETS_ALLOWED_BONUS: 9 } } }
    }
  )
  await Race.updateMany({}, { maxPlanetsAllowed: 5 })
  await Planet.updateOne(
    { _id: arrakis._id },
    { ownerId: playerId, resources: 1e6, lastResourceProductionTime: state.lastProcessedTime }
  )
  const rival = await Player.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'rival', email: 'rival@example.org' },
    planets: { principal: player.planets.principal, colonies: [] }
  })
  const other = await Planet.create({
    ...arrakis.toObject(),
    _id: undefined,
    name: 'other',
    isSpecial: false,
    units: [],
    ownerId: String(rival._id),
    coordinates: { galaxy: 1, sector: 1, system: 1, planet: 12 }
  })
  await Player.updateOne({ _id: rival._id }, { 'planets.colonies': [other._id] })
  await Planet.updateMany({}, { exploredBy: [playerId, String(rival._id)], resourceQuality: 0 })
  return {
    ...context,
    playerId,
    home,
    arrakis,
    other,
    rival,
    rivalId: String(rival._id),
    second: state.lastProcessedTime
  }
}
type Context = Awaited<ReturnType<typeof setup>>

async function run(documents: unknown[], second: number) {
  await processTasks(documents as ITaskDocument[], { lastProcessedTime: second })
}

async function build(
  { arrakis, second }: Context,
  playerId: string,
  { name }: { name: string },
  amount = 1,
  planet = arrakis
) {
  const { _id } = await Unit.findOne({ name }).orFail()
  const order = await tasks.create(
    createStartBuildUnitsTask(playerId, String(planet._id), String(_id), amount, second)
  )
  await run([order], second)
  return (await tasks.findById(order._id).orFail()).errorCode
}

async function finishBuilds() {
  const [finish] = await tasks.find({ status: 'PENDING', type: 'FINISH_BUILD_UNITS_TASK' })
  await run([finish], finish.executeTaskAt!)
}

const heroPerk = async (playerId: string) =>
  (await Player.findById(playerId).orFail()).perks.find(
    ({ sourceName }) => sourceName === hero.name
  )

// The player has the hero, with its bonus, among the given units.
async function giveHeroPerk({ playerId }: Context) {
  const { _id, name, bonus } = await Unit.findOne({ name: hero.name }).orFail()
  const perk = { type: 'Unit', sourceName: name, sourceId: String(_id), bonus }
  await Player.updateOne({ _id: playerId }, { $push: { perks: perk } })
}

async function addFleet(
  { player, home, second }: Context,
  units: Units,
  to: Context['arrakis'],
  fleet: object = {}
) {
  const catalog = await addUnitsToPlanet(player, home, units)
  await Surface.deleteOne({ _id: catalog._id })
  return Fleet.create({
    playerId: String(player._id),
    units: catalog.units,
    fromPlanet: home,
    toPlanet: to,
    startedAt: second - 1_000,
    arriveAt: second + 60_000,
    duration: 61_000,
    fleetType: 'DEPLOY_FLEET_TYPE' as FleetTypes,
    resources: 40,
    ...fleet
  })
}
const inOrbit = { isStationed: true, stationedAt: 1 }

async function addExpiry(planet: Context['arrakis'], conquerorId: string, endsAt: number) {
  const expiry = await tasks.create({
    type: 'FINISH_CONQUEST_TASK',
    data: { planetId: String(planet._id) },
    executeTaskAt: endsAt,
    status: 'PENDING',
    isCancellable: false,
    parentTaskId: '0'.repeat(24),
    history: []
  })
  const conquest = { playerId: conquerorId, startedAt: 0, endsAt, taskId: String(expiry._id) }
  await Planet.updateOne({ _id: planet._id }, { conquests: [conquest] })
  return expiry
}

async function abandon({ playerId, arrakis, second }: Context) {
  const order = await tasks.create(
    createTask({
      type: ABANDON_PLANET_TASK_TYPE,
      data: { playerId, planetId: String(arrakis._id) },
      executeTaskAt: second
    })
  )
  await run([order], second)
  expect((await Planet.findById(arrakis._id).orFail()).ownerId).toBeNull()
}

// The countdown of the rival ends with enough units to win any battle.
async function conquer(context: Context) {
  const { rival, rivalId, arrakis, second } = context
  await addUnitsToPlanet(rival, arrakis, [some(testRaceTroopUnit, 5_000)])
  await run([await addExpiry(arrakis, rivalId, second)], second)
  expect((await Planet.findById(arrakis._id).orFail()).ownerId).toBe(rivalId)
}

const amounts = (units: { unit: { name: string }; amount: number }[] = []) =>
  Object.fromEntries(units.map(({ unit, amount }) => [unit.name, amount]))
async function surfaceOf(playerId: string, planet: { _id: unknown }) {
  const surface = await Surface.findOne({ player: playerId, planet: planet._id }).populate(
    'units.unit'
  )
  return amounts(surface?.units)
}
async function fleetUnits(fleet: { _id: unknown }) {
  return amounts((await Fleet.findById(fleet._id).populate('units.unit').orFail()).units)
}

describe('creation of the universe', () => {
  it('links the units and gives Arrakis a garrison', async () => {
    const context = await setup()
    await Planet.updateOne({ _id: context.arrakis._id }, { resourceQuality: 100, ownerId: null })
    const planet = await Planet.findById(context.arrakis._id).populate('units').orFail()
    expect(planet.units.map(({ name }) => name)).toEqual(arrakisUnits.map(({ name }) => name))
    await createInitialGarrisons()
    const garrison = await Surface.findOne({ planet: planet._id, player: null }).orFail()
    expect(garrison.units.length).toBeGreaterThan(0)
  })

  it('never gives Arrakis as a home planet', async () => {
    const { arrakis } = await setup()
    await Planet.updateMany({}, { ownerId: null, isPrincipal: false, isExplored: false })
    const available = (await planetRepository.findAvailablePrincipalPlanetIds()).map(String)
    expect(available).not.toHaveLength(0)
    expect(available).not.toContain(String(arrakis._id))
  })
})

describe('build', () => {
  it.each(arrakisUnits)('$name is built by the owner without researches', async (unit) => {
    const context = await setup()
    const { playerId, arrakis } = context
    expect(await build(context, playerId, unit)).toBeNull()
    await finishBuilds()
    expect(await surfaceOf(playerId, arrakis)).toEqual({ [unit.name]: 1 })
  })

  it('gives the bonus of the hero, which can only be built once', async () => {
    const context = await setup()
    const { playerId } = context
    expect(await heroPerk(playerId)).toBeUndefined()
    await build(context, playerId, hero)
    await finishBuilds()
    expect((await heroPerk(playerId))?.bonus).toMatchObject(hero.bonus)
    expect(await build(context, playerId, hero)).toBe('HERO_ALREADY_BUILD')
  })

  it('is rejected on another planet and for other players', async () => {
    const context = await setup()
    const { playerId, rivalId, home, other } = context
    expect(await build(context, playerId, fremen, 1, home)).toBe('INVALID_UNIT')
    expect(await build(context, rivalId, fremen)).toBe('INVALID_PLANET_OWNER')
    expect(await build(context, rivalId, fremen, 1, other)).toBe('INVALID_UNIT')
  })
})

describe.each([
  ['abandoned', abandon],
  ['conquered', conquer]
])('when Arrakis is %s', (_name, lose) => {
  it('removes the hero and its bonus from another planet and keeps the other units', async () => {
    const context = await setup()
    const { player, playerId, home } = context
    await addUnitsToPlanet(player, home, [some(hero), some(fremen, 7), some(testRaceTroopUnit, 3)])
    await giveHeroPerk(context)
    await lose(context)
    expect(await surfaceOf(playerId, home)).toEqual({
      [fremen.name]: 7,
      [testRaceTroopUnit.name]: 3
    })
    expect(await heroPerk(playerId)).toBeUndefined()
  })

  it.each([
    ['outbound', {}],
    ['returning', { isReturning: true }]
  ])('removes the hero from an %s flight, which continues as planned', async (_flight, leg) => {
    const context = await setup()
    const units = [some(testRaceSpaceshipUnit, 2), some(hero), some(fremen, 4)]
    const fleet = await addFleet(context, units, context.other, leg)
    await giveHeroPerk(context)
    await lose(context)
    expect(await fleetUnits(fleet)).toEqual({ [testRaceSpaceshipUnit.name]: 2, [fremen.name]: 4 })
    const { arriveAt, resources, isFinished } = await Fleet.findById(fleet._id).orFail()
    expect({ arriveAt, resources, isFinished }).toEqual({
      arriveAt: fleet.arriveAt,
      resources: 40,
      isFinished: false
    })
    expect(await heroPerk(context.playerId)).toBeUndefined()
  })

  it('removes the hero from an orbit', async () => {
    const context = await setup()
    const orbit = await addFleet(
      context,
      [some(testRaceSpaceshipUnit, 2), some(hero)],
      context.other,
      inOrbit
    )
    await giveHeroPerk(context)
    await lose(context)
    expect(await fleetUnits(orbit)).toEqual({ [testRaceSpaceshipUnit.name]: 2 })
  })

  it('cancels a conquest whose only unit was the hero', async () => {
    const context = await setup()
    const { player, playerId, other, second } = context
    await addUnitsToPlanet(player, other, [some(hero)])
    const expiry = await addExpiry(other, playerId, second + 60_000)
    await giveHeroPerk(context)
    await lose(context)
    expect((await Planet.findById(other._id).orFail()).conquests).toHaveLength(0)
    expect((await tasks.findById(expiry._id).orFail()).status).toBe('CANCELLED')
    const messages = await Message.find({ playerId, type: 'CONQUEST_MESSAGE' })
    expect(messages.map(({ data }) => data)).toContainEqual(
      expect.objectContaining({ planet: 'other', status: 'FAILED', reason: 'NO_FORCES' })
    )
  })

  it('keeps a conquest with other units', async () => {
    const context = await setup()
    const { player, playerId, other, second } = context
    await addUnitsToPlanet(player, other, [some(hero), some(fremen)])
    await addExpiry(other, playerId, second + 60_000)
    await lose(context)
    expect((await Planet.findById(other._id).orFail()).conquests).toHaveLength(1)
  })

  it('does not touch the hero of another player', async () => {
    const context = await setup()
    const { rival, rivalId, other } = context
    await addUnitsToPlanet(rival, other, [some(hero)])
    await lose(context)
    expect(await surfaceOf(rivalId, other)).toEqual({ [hero.name]: 1 })
  })
})

it('lets the hero defend Arrakis before it disappears, and the new owner can build another', async () => {
  const context = await setup()
  const { player, playerId, rivalId, arrakis } = context
  await addUnitsToPlanet(player, arrakis, [some(hero), some(sandworm)])
  await giveHeroPerk(context)
  await conquer(context)
  const report = await Message.countDocuments({ playerId, type: 'BATTLE_REPORT_MESSAGE' })
  expect(report).toBe(1)
  expect(await surfaceOf(playerId, arrakis)).not.toHaveProperty(hero.name)
  expect(await heroPerk(playerId)).toBeUndefined()

  expect(await build(context, playerId, hero)).toBe('INVALID_PLANET_OWNER')
  // the invaders exceed the population of the rival
  await Surface.deleteMany({ player: rivalId })
  expect(await build(context, rivalId, hero)).toBeNull()
})

it('does not remove heroes when another colony is lost', async () => {
  const context = await setup()
  const { player, playerId, home, arrakis } = context
  await Planet.updateOne({ _id: arrakis._id }, { isSpecial: false, units: [] })
  await addUnitsToPlanet(player, home, [some(hero)])
  await giveHeroPerk(context)
  await abandon(context)
  expect(await surfaceOf(playerId, home)).toEqual({ [hero.name]: 1 })
  expect(await heroPerk(playerId)).toBeDefined()
})

it('keeps everything if losing the planet fails', async () => {
  const context = await setup()
  const { player, playerId, home, arrakis } = context
  await addUnitsToPlanet(player, home, [some(hero)])
  await giveHeroPerk(context)
  jest.spyOn(Surface, 'findOne').mockImplementationOnce(() => {
    throw new Error('database failure')
  })
  await expect(abandon(context)).rejects.toThrow('database failure')
  jest.restoreAllMocks()
  expect((await Planet.findById(arrakis._id).orFail()).ownerId).toBe(playerId)
  expect(await surfaceOf(playerId, home)).toEqual({ [hero.name]: 1 })
  expect(await heroPerk(playerId)).toBeDefined()
})

it('cancels the hero that is being built', async () => {
  const context = await setup()
  const { playerId, arrakis } = context
  await build(context, playerId, hero)
  await abandon(context)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
  const planet = await Planet.findById(arrakis._id).orFail()
  expect(planet.unitBuild.troops.activeBuild).toBeUndefined()
})
