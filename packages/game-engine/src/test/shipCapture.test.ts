import { Types } from 'mongoose'

import boardShips from '../domain/fleets/boardShips'
import calculateCurrentPlayerEnergy from '../domain/units/calculateCurrentPlayerEnergy'
import { INDEPENDENT_GARRISON_RACE } from '../domain/units/independentGarrison'
import isCapturedShip from '../domain/units/isCapturedShip'
import isValidUnitAmount from '../domain/units/isValidUnitAmount'
import mergeUnits from '../domain/fleets/mergeUnits'
import prepareForces from '../application/engine/prepareForces'
import { stationShips } from '../application/tasks/fleetStation'
import { FleetTypes } from '../domain/types/IFleet'
import AllianceModel from '../infrastructure/mongodb/models/AllianceModel'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  FleetTestContext,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import { testRaceDefenseUnit, testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const ENEMY_SHIP = 'ENEMY_FRIGATE'
const ENEMY_FIGHTER = 'ENEMY_FIGHTER'
const CARRIER = 'CARRIER'
const ship = testRaceSpaceshipUnit.name

const enemyStats = { ...testRaceSpaceshipUnit.stats, attack: 0, shield: 0, health: 1 }

async function createUnits() {
  const frigate = {
    ...testRaceSpaceshipUnit,
    name: ENEMY_SHIP,
    raceName: 'HUMANS_RACE_NAME',
    subtype: 'FRIGATE' as const,
    stats: enemyStats
  }
  const fighter = {
    ...testRaceSpaceshipUnit,
    name: ENEMY_FIGHTER,
    subtype: 'STAR_FIGHTER' as const,
    stats: { ...enemyStats, speed: 100 }
  }
  const carrier = {
    ...testRaceSpaceshipUnit,
    name: CARRIER,
    subtype: 'CARRIER' as const,
    // it destroys nothing, so the captures come from the other ships
    stats: { ...testRaceSpaceshipUnit.stats, attack: 0, starFighterCapacity: 2 }
  }
  await UnitModel.create([frigate, fighter, carrier])
}

async function prepare() {
  const context = await getFleetTestContext()
  await createUnits()
  await UnitModel.updateOne({ name: ship }, { 'stats.attack': 1e5, 'stats.health': 1e5 })
  await UnitModel.updateOne(
    { name: testRaceDefenseUnit.name },
    { 'stats.attack': 1e5, 'stats.health': 1e5 }
  )
  const owner = await PlayerModel.create({
    ...context.player.toObject(),
    _id: undefined,
    user: { username: 'owner', email: 'owner@example.org' }
  })
  context.toPlanet.ownerId = String(owner._id)
  context.toPlanet.exploredBy = [String(context.player._id)]
  await context.toPlanet.save()
  return { ...context, owner }
}

async function setCapture(playerId: Types.ObjectId, bonus: number) {
  await PlayerModel.updateOne(
    { _id: playerId },
    {
      perks: [
        {
          type: 'Race',
          sourceName: 'race',
          sourceId: 'race',
          bonus: { FLEET_CAPTURE_BONUS: bonus, MAX_FLEETS_ALLOWED_BONUS: 4 }
        }
      ]
    }
  )
}

type Amounts = { unitName: string; amount: number }[]

async function attack(context: FleetTestContext, fleet: Amounts) {
  await addUnitsToPlanet(context.player, context.fromPlanet, fleet)
  await processTestTasks(
    [await createStartFleetTestTask(context, fleet, 'ATTACK_FLEET_TYPE')],
    context.state
  )
  await processPending(context)
}

async function processPending({ state }: FleetTestContext) {
  await processTestTasks(await getTaskModel().find({ status: 'PENDING' }), state)
}

function amounts(units: { unit: { name: string }; amount: number }[] = []) {
  return Object.fromEntries(units.map(({ unit, amount }) => [unit.name, amount]))
}

async function getSurface(playerId: unknown, planetId: unknown) {
  const surface = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    String(playerId),
    String(planetId)
  )
  return amounts(surface?.units)
}

it('the attacker brings the captured ships home, and they use energy', async () => {
  const context = await prepare()
  const { player, owner, fromPlanet, toPlanet } = context
  await setCapture(player._id, 20)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 10 }])
  await attack(context, [{ unitName: ship, amount: 5 }])

  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(back.isReturning).toBe(true)
  const fleet = { [ship]: 5, [ENEMY_SHIP]: 2 }
  expect(amounts(back.units)).toEqual(fleet)
  expect(await getSurface(owner._id, toPlanet._id)).toEqual({})

  await processPending(context)
  expect(await getSurface(player._id, fromPlanet._id)).toEqual(fleet)
  const surfaces = await playerUnitsRepository.findPlayerUnits(String(player._id))
  expect(calculateCurrentPlayerEnergy(player, surfaces, [])).toBe(
    7 * testRaceSpaceshipUnit.energyCost
  )

  // the captured ships obey orders as any other ship
  const captured = [{ unitName: ENEMY_SHIP, amount: 2 }]
  await processTestTasks(
    [await createStartFleetTestTask(context, captured, 'DEPLOY_FLEET_TYPE')],
    context.state
  )
  const flight = await FleetModel.findOne({ isFinished: false }).populate('units.unit')
  expect(amounts(flight!.units)).toEqual({ [ENEMY_SHIP]: 2 })
})

it('captures without free energy, but then no ship can be built', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  await UnitModel.updateOne({ name: ENEMY_SHIP }, { energyCost: 1e6 })
  await setCapture(player._id, 100)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 3 }])
  await attack(context, [{ unitName: ship, amount: 5 }])
  const fleets = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(amounts(fleets[0].units)).toEqual({ [ship]: 5, [ENEMY_SHIP]: 3 })
  expect(isValidUnitAmount(testRaceSpaceshipUnit, 1, player, [], [])).toBe(true)
  expect(isValidUnitAmount(testRaceSpaceshipUnit, 1, player, [], fleets)).toBe(false)
})

it('a ship of another race can be captured again, and joins the same ships of its new owner', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  await setCapture(player._id, 100)
  // the owner is a pirate too, with a human ship
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 3 }])
  await attack(context, [
    { unitName: ship, amount: 5 },
    { unitName: ENEMY_SHIP, amount: 1 }
  ])
  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  const { [ENEMY_SHIP]: captured } = amounts(back.units)
  expect(captured).toBeGreaterThanOrEqual(3)
  expect(back.units).toHaveLength(2)
})

it('the fighters without a carrier stay on the planet', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  await setCapture(player._id, 100)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_FIGHTER, amount: 10 }])
  await attack(context, [
    { unitName: ship, amount: 5 },
    { unitName: CARRIER, amount: 2 }
  ])
  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(amounts(back.units)[ENEMY_FIGHTER]).toBe(4)
  expect(await getSurface(player._id, toPlanet._id)).toEqual({
    [ENEMY_FIGHTER]: 6
  })
})

it('the owner of the planet keeps the ships that captures when defending', async () => {
  const context = await prepare()
  const { owner, toPlanet } = context
  await setCapture(owner._id, 50)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: testRaceDefenseUnit.name, amount: 5 }])
  await attack(context, [{ unitName: ENEMY_SHIP, amount: 4 }])
  expect(await getSurface(owner._id, toPlanet._id)).toEqual({
    [testRaceDefenseUnit.name]: 5,
    [ENEMY_SHIP]: 2
  })
  expect(await FleetModel.countDocuments({ isFinished: false })).toBe(0)
})

it('the ships wait in orbit when the capturer has no fleet left', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  const ally = await PlayerModel.create({
    ...player.toObject(),
    _id: undefined,
    user: { username: 'ally', email: 'ally@example.org' }
  })
  await AllianceModel.create({
    name: 'Allies',
    founder: String(owner._id),
    members: [String(owner._id), String(ally._id)]
  })
  await setCapture(ally._id, 100)
  // only troops, which destroy the cruisers from the surface
  await UnitModel.updateOne(
    { name: testRaceTroopUnit.name },
    { 'stats.attack': 1e5, 'stats.health': 1e5 }
  )
  await UnitModel.updateOne({ name: ship }, { 'stats.attack': 1, 'stats.health': 1 })
  await addUnitsToPlanet(ally, toPlanet, [{ unitName: testRaceTroopUnit.name, amount: 20 }])
  await attack(context, [{ unitName: ship, amount: 3 }])
  const [orbit] = await fleetRepository.findOrbit(String(toPlanet._id), String(ally._id))
  expect(amounts(orbit.units)).toEqual({ [ship]: 3 })
  expect(await PlayerUnitsModel.countDocuments({ player: ally._id })).toBe(1)
  expect((await PlanetModel.findById(toPlanet._id))!.ownerId).toBe(String(owner._id))
})

it('captures nothing without the bonus', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  await setCapture(player._id, 0)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 10 }])
  await attack(context, [{ unitName: ship, amount: 5 }])
  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(amounts(back.units)).toEqual({ [ship]: 5 })
})

it('a captured carrier can take captured fighters', () => {
  const stats = testRaceSpaceshipUnit.stats
  const carrier = {
    ...testRaceSpaceshipUnit,
    name: CARRIER,
    stats: { ...stats, starFighterCapacity: 3 }
  }
  const fighter = {
    ...testRaceSpaceshipUnit,
    name: ENEMY_FIGHTER,
    subtype: 'STAR_FIGHTER' as const
  }
  const { aboard, left } = boardShips(
    [],
    [
      { unit: fighter, amount: 5 },
      { unit: carrier, amount: 1 }
    ]
  )
  expect(amounts(aboard)).toEqual({ [CARRIER]: 1, [ENEMY_FIGHTER]: 3 })
  expect(amounts(left)).toEqual({ [ENEMY_FIGHTER]: 2 })
})

it('the captured ships are the ones of another race', () => {
  const human = { type: 'SPACESHIP', raceName: 'HUMANS_RACE_NAME' } as const
  expect(isCapturedShip(human, 'PIRATES_RACE_NAME')).toBe(true)
  expect(isCapturedShip(human, 'HUMANS_RACE_NAME')).toBe(false)
  // an independent garrison, a troop and a ship of a special planet
  expect(isCapturedShip(human, undefined)).toBe(false)
  expect(isCapturedShip(human, INDEPENDENT_GARRISON_RACE)).toBe(false)
  expect(isCapturedShip({ ...human, type: 'TROOP' }, 'PIRATES_RACE_NAME')).toBe(false)
  expect(isCapturedShip({ type: 'SPACESHIP' }, 'PIRATES_RACE_NAME')).toBe(false)
})

describe('delivery to several fleets of the player', () => {
  type Order = { units: Amounts; type?: FleetTypes; isReturning?: boolean; isLocal?: boolean }

  const cruisers = { unitName: ship, amount: 5 }

  async function station(
    { toPlanet, state }: FleetTestContext,
    playerId: Types.ObjectId,
    fleet: Amounts
  ) {
    const units = await UnitModel.find()
    const ships = fleet.map(({ unitName, amount }) => ({
      unit: units.find(({ name }) => name === unitName)!,
      amount
    }))
    await stationShips(toPlanet, String(playerId), ships, state.lastProcessedTime)
  }

  // Sends all the fleets and makes them arrive in the same second.
  async function sendTogether(context: FleetTestContext, orders: Order[]) {
    const { player, fromPlanet, toPlanet, state } = context
    const units = orders.filter(({ isLocal }) => !isLocal).flatMap((order) => order.units)
    const garrison = mergeUnits(
      units.map(({ unitName, amount }) => ({ unit: { name: unitName }, amount }))
    )
    await addUnitsToPlanet(
      player,
      fromPlanet,
      garrison.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
    )
    for (const { units, type = 'ATTACK_FLEET_TYPE', isReturning = false, isLocal } of orders) {
      const origin = isLocal ? { ...context, fromPlanet: toPlanet } : context
      await processTestTasks([await createStartFleetTestTask(origin, units, type)], state)
      const flight = await FleetModel.findOne({ isFinished: false, isStationed: false })
        .sort({ _id: -1 })
        .orFail()
      await flight.updateOne({ isReturning })
    }
    const flights = await FleetModel.find({ isFinished: false, isStationed: false })
    expect(flights).toHaveLength(orders.length)
    const arriveAt = Math.max(...flights.map((flight) => flight.arriveAt))
    await FleetModel.updateMany({ isFinished: false, isStationed: false }, { arriveAt })
    await getTaskModel().updateMany({ status: 'PENDING' }, { executeTaskAt: arriveAt })
    await processPending(context)
    expect(await getTaskModel().countDocuments({ status: 'ERROR' })).toBe(0)
  }

  // Everything that the player has in the database around the attacked planet.
  async function findDelivery(playerId: Types.ObjectId, planetId: Types.ObjectId) {
    const id = String(playerId)
    const fleets = await fleetRepository.findFleetsByPlayerId(id)
    const orbits = fleets.filter(({ isStationed }) => isStationed)
    return {
      returning: fleets.filter(({ isReturning }) => isReturning).map(({ units }) => amounts(units)),
      orbit: orbits.map(({ units }) => amounts(units)),
      surface: await getSurface(id, planetId)
    }
  }

  async function prepareCapture(garrison: Amounts) {
    const context = await prepare()
    await setCapture(context.player._id, 100)
    await addUnitsToPlanet(context.owner, context.toPlanet, garrison)
    return context
  }

  it('the fighters use the carriers in orbit', async () => {
    const context = await prepareCapture([{ unitName: ENEMY_FIGHTER, amount: 10 }])
    await station(context, context.player._id, [{ unitName: CARRIER, amount: 5 }])
    await sendTogether(context, [{ units: [cruisers] }])
    expect(await findDelivery(context.player._id, context.toPlanet._id)).toEqual({
      returning: [{ [ship]: 5 }],
      orbit: [{ [CARRIER]: 5, [ENEMY_FIGHTER]: 10 }],
      surface: {}
    })
  })

  it('the fighters use the carriers of another attack', async () => {
    const context = await prepareCapture([{ unitName: ENEMY_FIGHTER, amount: 10 }])
    await sendTogether(context, [
      { units: [cruisers] },
      { units: [{ unitName: CARRIER, amount: 5 }] }
    ])
    expect(await findDelivery(context.player._id, context.toPlanet._id)).toEqual({
      returning: [{ [ship]: 5 }, { [CARRIER]: 5, [ENEMY_FIGHTER]: 10 }],
      orbit: [],
      surface: {}
    })
  })

  it('only the fighters without a place in any fleet stay on the surface', async () => {
    const context = await prepareCapture([{ unitName: ENEMY_FIGHTER, amount: 10 }])
    await station(context, context.player._id, [
      { unitName: CARRIER, amount: 2 },
      { unitName: ENEMY_FIGHTER, amount: 1 }
    ])
    await sendTogether(context, [{ units: [cruisers, { unitName: CARRIER, amount: 1 }] }])
    expect(await findDelivery(context.player._id, context.toPlanet._id)).toEqual({
      returning: [{ [ship]: 5, [CARRIER]: 1, [ENEMY_FIGHTER]: 2 }],
      orbit: [{ [CARRIER]: 2, [ENEMY_FIGHTER]: 4 }],
      surface: { [ENEMY_FIGHTER]: 5 }
    })
  })

  const attackOrder: Order = { units: [cruisers] }
  const stayingOrders: [string, Order][] = [
    ['a deployment', { units: [cruisers], type: 'DEPLOY_FLEET_TYPE' }],
    ['a fleet that completes its return', { units: [cruisers], isReturning: true }],
    ['a mission to the same planet', { units: [cruisers], isLocal: true }]
  ]

  it.each(
    stayingOrders.flatMap(([name, order]) => [
      { name, first: 'the attack', orders: [attackOrder, order] },
      { name, first: 'the other', orders: [order, attackOrder] }
    ])
  )('the attack has priority over $name, when $first is first', async ({ orders }) => {
    const context = await prepareCapture([{ unitName: ENEMY_SHIP, amount: 10 }])
    if (orders.some(({ isLocal }) => isLocal)) {
      await station(context, context.player._id, [cruisers])
    }
    await sendTogether(context, orders)
    expect(await findDelivery(context.player._id, context.toPlanet._id)).toEqual({
      returning: [{ [ship]: 5, [ENEMY_SHIP]: 10 }],
      orbit: [{ [ship]: 5 }],
      surface: {}
    })
  })

  it('a captured carrier takes fighters captured in the same battle', async () => {
    const context = await prepareCapture([
      { unitName: CARRIER, amount: 2 },
      { unitName: ENEMY_FIGHTER, amount: 5 }
    ])
    await sendTogether(context, [{ units: [cruisers] }])
    expect(await findDelivery(context.player._id, context.toPlanet._id)).toEqual({
      returning: [{ [ship]: 5, [CARRIER]: 2, [ENEMY_FIGHTER]: 4 }],
      orbit: [],
      surface: { [ENEMY_FIGHTER]: 1 }
    })
  })

  it('the allies do not get the captured ships', async () => {
    const context = await prepareCapture([{ unitName: ENEMY_FIGHTER, amount: 10 }])
    const { player, toPlanet } = context
    const ally = await PlayerModel.create({
      ...player.toObject(),
      _id: undefined,
      user: { username: 'ally', email: 'ally@example.org' }
    })
    await AllianceModel.create({
      name: 'Allies',
      founder: String(player._id),
      members: [String(player._id), String(ally._id)]
    })
    await station(context, ally._id, [{ unitName: CARRIER, amount: 5 }])
    await sendTogether(context, [{ units: [cruisers] }])
    expect(await findDelivery(player._id, toPlanet._id)).toEqual({
      returning: [{ [ship]: 5 }],
      orbit: [],
      surface: { [ENEMY_FIGHTER]: 10 }
    })
    expect(await findDelivery(ally._id, toPlanet._id)).toEqual({
      returning: [],
      orbit: [{ [CARRIER]: 5 }],
      surface: {}
    })
  })

  it('a new colony keeps the captured ships', async () => {
    const context = await prepare()
    const { player, toPlanet } = context
    await setCapture(player._id, 100)
    toPlanet.ownerId = null
    await toPlanet.save()
    const units = await UnitModel.find({ name: [ENEMY_SHIP, ENEMY_FIGHTER] })
    await playerUnitsRepository.insertIndependentUnits([
      {
        planet: toPlanet._id,
        stationedAt: 1,
        units: units.map(({ _id }) => ({ unit: _id, amount: 3 }))
      }
    ])
    const troop = { unitName: testRaceTroopUnit.name, amount: 10 }
    await sendTogether(context, [{ units: [cruisers, troop], type: 'COLONIZE_FLEET_TYPE' }])
    expect((await PlanetModel.findById(toPlanet._id))!.ownerId).toBe(String(player._id))
    expect(await findDelivery(player._id, toPlanet._id)).toEqual({
      returning: [],
      orbit: [],
      surface: { [ship]: 5, [troop.unitName]: 10, [ENEMY_SHIP]: 3, [ENEMY_FIGHTER]: 3 }
    })
  })

  it.each([
    { amount: 3, orbit: [{ [ship]: 3, [ENEMY_FIGHTER]: 3 }], fighters: 2 },
    // only fighters: no empty fleet stays in orbit
    { amount: 0, orbit: [], fighters: 5 }
  ])('without fleets, $amount captured carriers wait in orbit', async (expected) => {
    const context = await prepare()
    const { owner, toPlanet } = context
    const ally = await PlayerModel.create({
      ...owner.toObject(),
      _id: undefined,
      user: { username: 'ally', email: 'ally@example.org' }
    })
    await AllianceModel.create({
      name: 'Allies',
      founder: String(owner._id),
      members: [String(owner._id), String(ally._id)]
    })
    await setCapture(ally._id, 100)
    await UnitModel.updateOne(
      { name: testRaceTroopUnit.name },
      { 'stats.attack': 1e5, 'stats.health': 1e5 }
    )
    // the troops can destroy cruisers, so here they are the carriers
    await UnitModel.updateOne(
      { name: ship },
      { 'stats.attack': 0, 'stats.health': 1, 'stats.starFighterCapacity': 1 }
    )
    const troops = { unitName: testRaceTroopUnit.name, amount: 20 }
    await addUnitsToPlanet(ally, toPlanet, [troops])
    const fleet = [
      { unitName: ship, amount: expected.amount },
      { unitName: ENEMY_FIGHTER, amount: 5 }
    ].filter(({ amount }) => amount > 0)
    await sendTogether(context, [{ units: fleet }])
    expect(await findDelivery(ally._id, toPlanet._id)).toEqual({
      returning: [],
      orbit: expected.orbit,
      surface: { [troops.unitName]: 20, [ENEMY_FIGHTER]: expected.fighters }
    })
  })
})

it('the captured ships add no cargo space to the loot, but can carry later', async () => {
  const context = await prepare()
  const { player, owner, fromPlanet, toPlanet } = context
  await setCapture(player._id, 100)
  await UnitModel.updateOne({ name: ENEMY_SHIP }, { 'stats.cargo': 50_000 })
  await PlanetModel.updateMany(
    { _id: { $in: [fromPlanet._id, toPlanet._id] } },
    { resources: 100_000 }
  )
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 1 }])
  await attack(context, [{ unitName: ship, amount: 5 }])
  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(back.resources).toBe(5 * testRaceSpaceshipUnit.stats.cargo)
  expect(amounts(back.units)).toEqual({ [ship]: 5, [ENEMY_SHIP]: 1 })

  await processPending(context)
  const cargo = [{ unitName: ENEMY_SHIP, amount: 1 }]
  await processTestTasks(
    [await createStartFleetTestTask(context, cargo, 'DEPLOY_FLEET_TYPE', 50_000)],
    context.state
  )
  const [flight] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(flight.resources).toBe(50_000)
  expect(amounts(flight.units)).toEqual({ [ENEMY_SHIP]: 1 })
})

it('a battle marks the ships of another race of a player, not the ones of a garrison', async () => {
  const { player, toPlanet, state } = await prepare()
  const race = { ...player.toObject().race, name: 'PIRATES_RACE_NAME' }
  const units = [{ unit: (await UnitModel.findOne({ name: ENEMY_SHIP }))!, amount: 1 }]
  const presence = {
    stationed: [
      { player: null, units },
      { player: { ...player.toObject(), race }, units }
    ],
    orbit: [],
    orbitPlayers: new Map(),
    sideByPlayerId: new Map()
  } as unknown as Parameters<typeof prepareForces>[3]
  const { forces } = prepareForces([], toPlanet, state.lastProcessedTime, presence)
  expect(forces.map((force) => force.units[0].unit.captured)).toEqual([false, true])
})
