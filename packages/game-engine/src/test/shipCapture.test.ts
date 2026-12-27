import { Types } from 'mongoose'

import units from '../assets/units/units'
import boardShips from '../domain/fleets/boardShips'
import calculateCurrentPlayerEnergy from '../domain/units/calculateCurrentPlayerEnergy'
import { createCapturedUnit, getCapturedName } from '../domain/units/capturedUnits'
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
    stats: { ...testRaceSpaceshipUnit.stats, starFighterCapacity: 2 }
  }
  await UnitModel.create([
    frigate,
    fighter,
    carrier,
    ...[frigate, fighter].map((unit) => createCapturedUnit(unit))
  ])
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
          bonus: { FLEET_CAPTURE_BONUS: bonus }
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

it('the attacker brings the captured ships home, and they use no energy', async () => {
  const context = await prepare()
  const { player, owner, fromPlanet, toPlanet } = context
  await setCapture(player._id, 20)
  await addUnitsToPlanet(owner, toPlanet, [{ unitName: ENEMY_SHIP, amount: 10 }])
  await attack(context, [{ unitName: ship, amount: 5 }])

  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(back.isReturning).toBe(true)
  const fleet = { [ship]: 5, [getCapturedName(ENEMY_SHIP)]: 2 }
  expect(amounts(back.units)).toEqual(fleet)
  expect(await getSurface(owner._id, toPlanet._id)).toEqual({})

  await processPending(context)
  expect(await getSurface(player._id, fromPlanet._id)).toEqual(fleet)
  const surfaces = await playerUnitsRepository.findPlayerUnits(String(player._id))
  const withoutBuilds = { ...player.toObject(), planets: { ...player.planets, colonies: [] } }
  expect(calculateCurrentPlayerEnergy(withoutBuilds, surfaces, [])).toBe(
    5 * testRaceSpaceshipUnit.energyCost
  )

  // the captured ships obey orders as any other ship
  const captured = [{ unitName: getCapturedName(ENEMY_SHIP), amount: 2 }]
  await processTestTasks(
    [await createStartFleetTestTask(context, captured, 'DEPLOY_FLEET_TYPE')],
    context.state
  )
  const flight = await FleetModel.findOne({ isFinished: false }).populate('units.unit')
  expect(amounts(flight!.units)).toEqual({ [getCapturedName(ENEMY_SHIP)]: 2 })
})

it('a captured ship cannot be captured again', async () => {
  const context = await prepare()
  const { player, owner, toPlanet } = context
  await setCapture(player._id, 100)
  await addUnitsToPlanet(owner, toPlanet, [
    { unitName: ENEMY_SHIP, amount: 3 },
    { unitName: getCapturedName(ENEMY_SHIP), amount: 7 }
  ])
  await attack(context, [{ unitName: ship, amount: 5 }])
  const [back] = await fleetRepository.findFleetsByPlayerId(String(player._id))
  expect(amounts(back.units)).toEqual({ [ship]: 5, [getCapturedName(ENEMY_SHIP)]: 3 })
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
  expect(amounts(back.units)[getCapturedName(ENEMY_FIGHTER)]).toBe(4)
  expect(await getSurface(player._id, toPlanet._id)).toEqual({
    [getCapturedName(ENEMY_FIGHTER)]: 6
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
    [getCapturedName(ENEMY_SHIP)]: 2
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
  await UnitModel.create(createCapturedUnit(testRaceSpaceshipUnit))
  await UnitModel.updateOne({ name: ship }, { 'stats.attack': 1, 'stats.health': 1 })
  await addUnitsToPlanet(ally, toPlanet, [{ unitName: testRaceTroopUnit.name, amount: 20 }])
  await attack(context, [{ unitName: ship, amount: 3 }])
  const [orbit] = await fleetRepository.findOrbit(String(toPlanet._id), String(ally._id))
  expect(amounts(orbit.units)).toEqual({ [getCapturedName(ship)]: 3 })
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

it('every capturable ship of the game has a captured version', () => {
  const captured = units.filter(({ name }) => name.startsWith('CAPTURED_'))
  const capturable = units.filter(({ isCapturable }) => isCapturable)
  expect(captured.map(({ name }) => name)).toEqual(
    capturable.map(({ name }) => getCapturedName(name))
  )
  for (const unit of captured) {
    expect(unit).toMatchObject({ energyCost: 0, isCapturable: false, isHero: false, bonus: {} })
    // the units with a race can be built
    expect(unit.raceName).toBeUndefined()
  }
})
