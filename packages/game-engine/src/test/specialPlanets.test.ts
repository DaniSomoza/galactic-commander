import processTasks from '../application/engine/processTasks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'
import { createTask } from '../application/tasks/taskFactory'
import createInitialGarrisons from '../application/universe/createInitialGarrisons'
import linkSpecialPlanetUnits from '../application/universe/linkSpecialPlanetUnits'
import specialPlanets from '../assets/planets/specialPlanets'
import races from '../assets/races/races'
import arrakisUnits from '../assets/units/specials/arrakisUnits'
import corelliaUnits from '../assets/units/specials/corelliaUnits'
import epsilonIiiUnits from '../assets/units/specials/epsilonIiiUnits'
import independentUnits from '../assets/units/independent/independentUnits'
import computedBonus from '../domain/bonus/computedBonus'
import upgradeBonus from '../domain/bonus/upgradeBonus'
import generatePlanets from '../domain/planets/generatePlanets'
import placeSpecialPlanets from '../domain/planets/placeSpecialPlanets'
import calculateResourceProduction from '../domain/resources/calculateResourceProduction'
import { FleetTypes } from '../domain/types/IFleet'
import { ABANDON_PLANET_TASK_TYPE } from '../domain/types/ITask'
import { BonusSchema } from '../infrastructure/mongodb/models/BonusModel'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Surface from '../infrastructure/mongodb/models/PlayerUnitsModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import Unit from '../infrastructure/mongodb/models/UnitModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext
} from './helpers/fleetTestHelpers'
import { testRaceDefenseUnit, testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const [fremen, hero, sandworm] = arrakisUnits
const tasks = getTaskModel()
const some = ({ name }: { name: string }, amount = 1) => ({ unitName: name, amount })
type Units = ReturnType<typeof some>[]

afterEach(() => jest.restoreAllMocks())

describe('placeSpecialPlanets', () => {
  it('turns a random planet into each special one and leaves the others as they were', () => {
    const planets = generatePlanets()
    const placed = placeSpecialPlanets(planets, specialPlanets)
    expect(placed).toHaveLength(planets.length)
    const special = placed.filter(({ isSpecial }) => isSpecial)
    expect(special.map(({ name }) => name).sort()).toEqual(
      specialPlanets.map(({ name }) => name).sort()
    )
    const arrakis = special.find(({ name }) => name === 'PLANET_ARRAKIS_NAME')!
    const index = placed.indexOf(arrakis)
    expect(arrakis).toMatchObject({
      name: 'PLANET_ARRAKIS_NAME',
      description: 'PLANET_ARRAKIS_DESCRIPTION',
      imgUrl: '/planets/special/arrakis.jpeg',
      coordinates: planets[index].coordinates,
      ownerId: null,
      isPrincipal: false,
      resourceQuality: 1_000
    })
    const others = special.filter((planet) => planet !== arrakis)
    expect(others.every(({ resourceQuality }) => resourceQuality === 100)).toBe(true)
    expect(placed.filter(({ isSpecial }) => !isSpecial)).toEqual(
      planets.filter((_planet, i) => !placed[i].isSpecial)
    )
  })

  it.each([undefined, 250, 1_000])('with quality %s has the usual resources', (resourceQuality) => {
    const planets = generatePlanets().slice(0, 1)
    const content = [{ ...specialPlanets[1], resourceQuality }]
    for (const [random, resources] of [
      [0, 100],
      [0.999999, 10_000]
    ]) {
      jest.spyOn(Math, 'random').mockReturnValue(random)
      expect(placeSpecialPlanets(planets, content)).toMatchObject([
        { resources, resourceQuality: resourceQuality ?? 100 }
      ])
    }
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

  it('has different planets and units', () => {
    for (const content of [specialPlanets, units]) {
      expect(new Set(content.map(({ name }) => name)).size).toBe(content.length)
    }
    expect(specialPlanets.every((planet) => planet.units.length > 0)).toBe(true)
  })

  it('only gives bonuses from heroes, and the database saves them', () => {
    for (const { type, isHero, isOrganic, isCapturable, bonus } of units) {
      expect(Object.keys(bonus).length > 0).toBe(isHero)
      expect(isCapturable).toBe(type === 'SPACESHIP' && !isHero && !isOrganic)
      expect(Object.keys(bonus).filter((key) => !(key in BonusSchema))).toEqual([])
    }
  })

  it('has ships that move and use energy', () => {
    for (const { stats, energyCost } of units.filter(({ type }) => type === 'SPACESHIP')) {
      expect(stats.speed).toBeGreaterThan(0)
      expect(energyCost).toBeGreaterThan(0)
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
async function setup(content = specialPlanets[0]) {
  await Unit.insertMany([...content.units, ...independentUnits])
  const context = await getFleetTestContext()
  const { player, fromPlanet: home, toPlanet: arrakis, state } = context
  const playerId = String(player._id)
  const { name, description } = content
  await Planet.updateOne({ _id: arrakis._id }, { name, description, isSpecial: true })
  await linkSpecialPlanetUnits([content])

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
async function giveHeroPerk({ playerId }: Context, { name: heroName } = hero) {
  const { _id, name, bonus } = await Unit.findOne({ name: heroName }).orFail()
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
// The arrival of the fleet, to check that it happens or that it is cancelled.
async function flight(context: Context, units: Units, fleet: object = {}) {
  const created = await addFleet(context, units, context.other, fleet)
  const arrival = await tasks.create({
    type: 'FINISH_FLEET_UNITS_TASK',
    data: { fleetId: String(created._id) },
    executeTaskAt: created.arriveAt,
    status: 'PENDING',
    isCancellable: true,
    history: []
  })
  await Fleet.updateOne({ _id: created._id }, { taskId: String(arrival._id) })
  return { fleet: created, arrival }
}
const read = (fleet: { _id: unknown }) => Fleet.findById(fleet._id).orFail()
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

// Babylon 5 is a ship: without it, its fleet may have no room for the rest.
describe('when a special planet with a hero ship is lost', () => {
  const [station] = epsilonIiiUnits
  const epsilon = specialPlanets.find(({ units }) => units === epsilonIiiUnits)!
  const fighter = { name: 'TEST_FIGHTER' }

  async function setupStation() {
    const context = await setup(epsilon)
    const ship = await Unit.findOne({ name: testRaceSpaceshipUnit.name }).lean().orFail()
    const stats = { ...ship.stats, starFighterCapacity: 0, cargo: 1 }
    await Unit.create({ ...ship, ...fighter, _id: undefined, subtype: 'STAR_FIGHTER', stats })
    await giveHeroPerk(context, station)
    return context
  }

  it.each([
    ['outbound', {}],
    ['returning', { isReturning: true }]
  ])('keeps the fighters of an %s flight and loses the rest', async (_flight, leg) => {
    const context = await setupStation()
    const units = [some(station), some(fighter, 5), some(testRaceTroopUnit, 9)]
    const { fleet, arrival } = await flight(context, units, leg)
    await abandon(context)
    expect(await fleetUnits(fleet)).toEqual({ [fighter.name]: 5 })
    expect(await read(fleet)).toMatchObject({
      arriveAt: fleet.arriveAt,
      resources: 5,
      isFinished: false
    })
    await run([await tasks.findById(arrival._id).orFail()], fleet.arriveAt)
    expect((await tasks.findById(arrival._id).orFail()).status).toBe('PROCESSED')
  })

  it('keeps the troops that fit in the other ships', async () => {
    const context = await setupStation()
    const { troopsCapacity } = testRaceSpaceshipUnit.stats
    const units = [
      some(station),
      some(testRaceSpaceshipUnit),
      some(testRaceTroopUnit, troopsCapacity + 7)
    ]
    const { fleet } = await flight(context, units)
    await abandon(context)
    expect(await fleetUnits(fleet)).toEqual({
      [testRaceSpaceshipUnit.name]: 1,
      [testRaceTroopUnit.name]: troopsCapacity
    })
  })

  it('leaves a valid transport when its cargo no longer fits', async () => {
    const context = await setupStation()
    const { fleet, arrival } = await flight(context, [some(station), some(fighter, 5)], {
      fleetType: 'TRANSPORT_FLEET_TYPE',
      deposit: 30
    })
    await abandon(context)
    expect(await read(fleet)).toMatchObject({ resources: 5, deposit: 5 })
    await run([await tasks.findById(arrival._id).orFail()], fleet.arriveAt)
    expect((await tasks.findById(arrival._id).orFail()).status).toBe('PROCESSED')
  })

  it('ends the flight, and cancels its arrival, when no ship remains', async () => {
    const context = await setupStation()
    const { fleet, arrival } = await flight(context, [some(station), some(testRaceTroopUnit, 9)])
    await conquer(context)
    expect(await read(fleet)).toMatchObject({ units: [], resources: 0, isFinished: true })
    expect((await tasks.findById(arrival._id).orFail()).status).toBe('CANCELLED')
    const { perks } = await Player.findById(context.playerId).orFail()
    expect(perks.map(({ sourceName }) => sourceName)).not.toContain(station.name)
  })

  it.each([
    ['abandoned', abandon],
    ['conquered', conquer]
  ])('lands what an orbit cannot keep, with its conquest (%s)', async (_name, lose) => {
    const context = await setupStation()
    const { playerId, other, second } = context
    const before = (await Planet.findById(other._id).orFail()).resources
    const units = [some(station), some(fighter, 5), some(testRaceTroopUnit, 9)]
    const orbit = await addFleet(context, units, other, inOrbit)
    await addExpiry(other, playerId, second + 60_000)
    await lose(context)
    expect(await read(orbit)).toMatchObject({ units: [], isFinished: true, isStationed: false })
    expect(await surfaceOf(playerId, other)).toEqual({
      [fighter.name]: 5,
      [testRaceTroopUnit.name]: 9
    })
    const planet = await Planet.findById(other._id).orFail()
    expect(planet.resources).toBe(before + 40)
    expect(planet.conquests).toHaveLength(1)
  })

  it('cancels a conquest whose only unit was the station', async () => {
    const context = await setupStation()
    const { playerId, other, second } = context
    const orbit = await addFleet(context, [some(station)], other, inOrbit)
    await addExpiry(other, playerId, second + 60_000)
    await abandon(context)
    expect((await read(orbit)).isFinished).toBe(true)
    expect((await Planet.findById(other._id).orFail()).conquests).toHaveLength(0)
  })

  it('removes the station from the surface of the lost planet', async () => {
    const context = await setupStation()
    const { player, playerId, arrakis } = context
    await addUnitsToPlanet(player, arrakis, [some(station), some(testRaceTroopUnit, 3)])
    await abandon(context)
    expect(await surfaceOf(playerId, arrakis)).toEqual({ [testRaceTroopUnit.name]: 3 })
    expect(await Fleet.countDocuments({ playerId, isStationed: true })).toBe(0)
  })

  // The Lisan al Gaib is from another planet, so it only disappears if it has no seat.
  async function addPassenger(context: Context) {
    await Unit.create(hero)
    await giveHeroPerk(context)
  }
  const legs: [string, object][] = [
    ['outbound', {}],
    ['returning', { isReturning: true }]
  ]

  it.each(legs)('removes the bonus of a hero lost with an %s flight', async (_flight, leg) => {
    const context = await setupStation()
    const { playerId, home, second } = context
    await addPassenger(context)
    const startedAt = second - 100_000
    await Planet.updateOne(
      { _id: home._id },
      { resources: 0, resourceQuality: 100, lastResourceProductionTime: startedAt }
    )
    const { perks } = await Player.findById(playerId).orFail()
    const bonus = computedBonus(perks, 'RESOURCE_PRODUCTION_BONUS')
    // Babylon 5 gives 10% and the Lisan al Gaib 25%
    expect(bonus).toBe(135)
    const { fleet } = await flight(context, [some(station), some(hero)], leg)

    await abandon(context)

    expect(await read(fleet)).toMatchObject({ units: [], isFinished: true })
    expect(await heroPerk(playerId)).toBeUndefined()
    // the bonus counts until the second of the loss
    const { resources, lastResourceProductionTime } = await Planet.findById(home._id).orFail()
    expect(lastResourceProductionTime).toBe(second)
    expect(resources).toBe(calculateResourceProduction(second, 0, startedAt, 100, bonus))
  })

  it.each(legs)('keeps the bonus of a hero with a seat in an %s flight', async (_flight, leg) => {
    const context = await setupStation()
    await addPassenger(context)
    const units = [some(station), some(testRaceSpaceshipUnit), some(hero)]
    const { fleet } = await flight(context, units, leg)
    await abandon(context)
    expect(await fleetUnits(fleet)).toEqual({ [testRaceSpaceshipUnit.name]: 1, [hero.name]: 1 })
    expect((await heroPerk(context.playerId))?.bonus).toMatchObject(hero.bonus)
  })

  it('keeps the bonus of a hero that an orbit lands on the surface', async () => {
    const context = await setupStation()
    const { playerId, other } = context
    await addPassenger(context)
    await addFleet(context, [some(station), some(hero)], other, inOrbit)
    await abandon(context)
    expect(await surfaceOf(playerId, other)).toEqual({ [hero.name]: 1 })
    expect((await heroPerk(playerId))?.bonus).toMatchObject(hero.bonus)
  })

  it.each(legs)('updates the bonus of the troops lost in an %s flight', async (_flight, leg) => {
    const context = await setupStation()
    const { player, playerId, home } = context
    const { troopsCapacity } = testRaceSpaceshipUnit.stats
    const bonus = { TROOPS_ATTACK_BONUS: 2 }
    await Unit.updateOne({ name: testRaceTroopUnit.name }, { bonus })
    await giveHeroPerk(context, testRaceTroopUnit)
    await addUnitsToPlanet(player, home, [some(testRaceTroopUnit, 3)])
    const troops = some(testRaceTroopUnit, troopsCapacity + 7)
    await flight(context, [some(station), some(testRaceSpaceshipUnit), troops], leg)
    await abandon(context)
    const { perks } = await Player.findById(playerId).orFail()
    const perk = perks.find(({ sourceName }) => sourceName === testRaceTroopUnit.name)
    // the garrison and the troops that still have a seat
    expect(perk?.bonus).toMatchObject(upgradeBonus(bonus, troopsCapacity + 3))
  })
})

// The Millennium Falcon gives cargo to all the fleets of the player. The cargo that they could
// carry at departure stays aboard: the limit is only checked again when a fleet is adjusted.
describe('when the bonus of cargo is lost', () => {
  const falcon = corelliaUnits.find(({ bonus }) => bonus.FLEET_CARGO_BONUS)!
  const corellia = specialPlanets.find(({ units }) => units === corelliaUnits)!
  const ships = some(testRaceSpaceshipUnit, 10)
  const base = testRaceSpaceshipUnit.stats.cargo * ships.amount
  const cargo = Math.floor(base * 1.15)

  async function setupFalcon() {
    const context = await setup(corellia)
    await giveHeroPerk(context, falcon)
    return context
  }

  async function arrive({ fleet, arrival }: Awaited<ReturnType<typeof flight>>) {
    await run([await tasks.findById(arrival._id).orFail()], fleet.arriveAt)
    const { status } = await tasks.findById(arrival._id).orFail()
    expect(status).toBe('PROCESSED')
  }

  it.each([
    ['outbound', { fleetType: 'DEPLOY_FLEET_TYPE' }],
    ['returning', { isReturning: true }]
  ])('an %s flight brings all its cargo home', async (_flight, leg) => {
    const context = await setupFalcon()
    const { player, home } = context
    await addUnitsToPlanet(player, home, [some(falcon)])
    const created = await flight(context, [ships], {
      ...leg,
      fromPlanet: context.other,
      toPlanet: home,
      resources: cargo
    })
    await abandon(context)
    expect(await read(created.fleet)).toMatchObject({ resources: cargo, isFinished: false })
    const before = (await Planet.findById(home._id).orFail()).resources
    await arrive(created)
    expect((await Planet.findById(home._id).orFail()).resources).toBe(before + cargo)
  })

  it('a transport delivers a deposit above the new limit', async () => {
    const context = await setupFalcon()
    const { other } = context
    const created = await flight(context, [ships], {
      fleetType: 'TRANSPORT_FLEET_TYPE',
      resources: cargo,
      deposit: cargo
    })
    await abandon(context)
    expect(await read(created.fleet)).toMatchObject({ resources: cargo, deposit: cargo })
    const before = (await Planet.findById(other._id).orFail()).resources
    await arrive(created)
    expect((await Planet.findById(other._id).orFail()).resources).toBe(before + cargo)
  })

  it('a flight that arrives in orbit leaves the excess on that planet', async () => {
    const context = await setupFalcon()
    const { playerId, other } = context
    const created = await flight(context, [ships], { resources: cargo })
    await abandon(context)
    const before = (await Planet.findById(other._id).orFail()).resources
    await arrive(created)
    const orbit = await Fleet.findOne({ playerId, isStationed: true }).orFail()
    expect(orbit.resources).toBe(base)
    expect((await Planet.findById(other._id).orFail()).resources).toBe(before + cargo - base)
  })

  it('an orbit keeps its cargo until it leaves, and the excess stays on the planet', async () => {
    const context = await setupFalcon()
    const { other, home, second } = context
    const orbit = await addFleet(context, [ships], other, { ...inOrbit, resources: cargo })
    await abandon(context)
    expect((await read(orbit)).resources).toBe(cargo)

    const before = (await Planet.findById(other._id).orFail()).resources
    const route = { ...context, fromPlanet: other, toPlanet: home }
    const order = await createStartFleetTestTask(route, [ships], 'DEPLOY_FLEET_TYPE', base)
    await run([order], second)
    expect((await tasks.findById(order._id).orFail()).errorCode).toBeNull()
    expect(await fleetUnits(orbit)).toEqual({ [ships.unitName]: ships.amount })
    expect(await read(orbit)).toMatchObject({ resources: base, isStationed: false })
    expect((await Planet.findById(other._id).orFail()).resources).toBe(before + cargo - base)
  })

  it('the bonus of a hero destroyed in a battle counts until the battle ends', async () => {
    const context = await setupFalcon()
    const { player, playerId, rival, other } = context
    await Planet.updateOne({ _id: other._id }, { resources: 0 })
    await Unit.updateOne({ name: falcon.name }, { 'stats.health': 1, 'stats.shield': 0 })
    await Unit.updateOne({ name: testRaceSpaceshipUnit.name }, { 'stats.health': 100_000 })
    await addUnitsToPlanet(rival, other, [some(testRaceDefenseUnit, 50)])
    const created = await flight(context, [some(falcon), ships], {
      fleetType: 'ATTACK_FLEET_TYPE',
      resources: cargo
    })
    await arrive(created)
    const back = await Fleet.findOne({ playerId, isReturning: true }).orFail()
    expect(await fleetUnits(back)).toEqual({ [ships.unitName]: ships.amount })
    expect(back.resources).toBe(cargo)
    const { perks } = await Player.findById(player._id).orFail()
    expect(perks.map(({ sourceName }) => sourceName)).not.toContain(falcon.name)
  })
})
