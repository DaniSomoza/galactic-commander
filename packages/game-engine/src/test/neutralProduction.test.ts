import { produceForNeutralPlanets } from '../application/engine/processResourceProduction'
import processTasks from '../application/engine/processTasks'
import { createTask } from '../application/tasks/taskFactory'
import specialPlanets from '../assets/planets/specialPlanets'
import computedBonus from '../domain/bonus/computedBonus'
import calculateResourceProduction from '../domain/resources/calculateResourceProduction'
import { FleetTypes } from '../domain/types/IFleet'
import { ExplorationReportMessageData } from '../domain/types/IMessage'
import { ABANDON_PLANET_TASK_TYPE, FINISH_CONQUEST_TASK_TYPE } from '../domain/types/ITask'
import Fleet from '../infrastructure/mongodb/models/FleetModel'
import Message from '../infrastructure/mongodb/models/MessageModel'
import Planet from '../infrastructure/mongodb/models/PlanetModel'
import Player from '../infrastructure/mongodb/models/PlayerModel'
import Race from '../infrastructure/mongodb/models/RaceModel'
import getTaskModel, { ITaskDocument } from '../infrastructure/mongodb/models/TaskModel'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  FleetTestContext,
  getFleetTestContext
} from './helpers/fleetTestHelpers'
import { testRaceProbeUnit, testRaceSpaceshipUnit, testRaceTroopUnit } from './mocks/unitMocks'

const HOUR = 3_600_000
const NOW = 10 * HOUR
const tasks = getTaskModel()

// Each ship carries 1,000 resources.
const ships = (amount: number) => ({ unitName: testRaceSpaceshipUnit.name, amount })
const troops = (amount: number) => ({ unitName: testRaceTroopUnit.name, amount })
const probe = { unitName: testRaceProbeUnit.name, amount: 1 }

// The production bonus of the player is 200%, and the target is an empty neutral planet.
async function setup(resourceQuality = 50) {
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet } = context
  const playerId = String(player._id)
  const bonus = { RESOURCE_PRODUCTION_BONUS: 100, MAX_FLEETS_ALLOWED_BONUS: 9 }
  await Player.updateOne(
    { _id: playerId },
    { perks: [{ type: 'Race', sourceName: 'race', sourceId: 'race', bonus }] }
  )
  await Race.updateMany({}, { maxPlanetsAllowed: 5 })
  await Planet.updateMany({}, { exploredBy: [playerId] })
  await Planet.updateOne({ _id: toPlanet._id }, { resourceQuality, resources: 0 })
  await addUnitsToPlanet(player, fromPlanet, [ships(40), troops(20), { ...probe, amount: 5 }])
  return { ...context, playerId }
}

const run = (documents: ITaskDocument[], second: number) =>
  processTasks(documents, { lastProcessedTime: second })

const readTarget = ({ toPlanet }: FleetTestContext) => Planet.findById(toPlanet._id).orFail()

async function launch(
  context: FleetTestContext,
  fleetType: FleetTypes,
  units: ReturnType<typeof ships>[],
  cargo = 0
) {
  const start = await createStartFleetTestTask(context, units, fleetType, cargo, undefined, cargo)
  await run([start], NOW)
  return tasks.findOne({ parentTaskId: String(start._id) }).orFail()
}

// All the fleets arrive in the given second.
async function arrive(arrivals: ITaskDocument[], second: number) {
  const ids = arrivals.map(({ _id }) => _id)
  await tasks.updateMany({ _id: { $in: ids } }, { executeTaskAt: second })
  await Fleet.updateMany({ taskId: { $in: ids.map(String) } }, { arriveAt: second })
  await run(await tasks.find({ _id: { $in: ids } }), second)
}

// The target has not been updated for one hour when the fleets arrive.
async function arriveAfterOneHour({ toPlanet }: FleetTestContext, arrivals: ITaskDocument[]) {
  const second = NOW + HOUR
  await Planet.updateOne({ _id: toPlanet._id }, { lastResourceProductionTime: NOW })
  await arrive(arrivals, second)
  return second
}

// The resources that a probe sees when it arrives in the given second.
async function explore(context: FleetTestContext, second: number) {
  await arrive([await launch(context, 'EXPLORE_FLEET_TYPE', [probe])], second)
  return lastReportedResources()
}

async function lastReportedResources() {
  const report = await Message.findOne({ type: 'EXPLORATION_REPORT_MESSAGE' })
    .sort({ _id: -1 })
    .orFail()
  return (report.data as ExplorationReportMessageData).planet.resources
}

// seconds, bonus of the owner, resources
it.each([
  [1, 100, 10],
  [60, 100, 600],
  [3_600, 100, 36_000],
  [86_400, 100, 864_000],
  [2_592_000, 100, 25_920_000],
  [1, 110, 11],
  [1, 150, 15],
  [1, 200, 20]
])('Arrakis produces in %i seconds with a bonus of %i%%: %i', (seconds, bonus, expected) => {
  const { resourceQuality } = specialPlanets[0]
  const resources = calculateResourceProduction(seconds * 1_000, 0, 0, resourceQuality!, bonus)
  expect(resources).toBeCloseTo(expected)
})

describe('production of the neutral planets', () => {
  it.each([
    [10, 360],
    [25, 900],
    [50, 1_800],
    [75, 2_700],
    [100, 3_600],
    [1_000, 36_000]
  ])('reports what a planet of %i%% produces in one hour', async (quality, expected) => {
    const context = await setup(quality)
    const arrival = await launch(context, 'EXPLORE_FLEET_TYPE', [probe])
    const second = await arriveAfterOneHour(context, [arrival])

    expect(await lastReportedResources()).toBe(expected)
    // the report is only a photo: nothing is written
    const planet = await readTarget(context)
    expect(planet.resources).toBe(0)
    expect(planet.lastResourceProductionTime).toBe(second - HOUR)
  })

  it('does not add the production again in the next exploration', async () => {
    const context = await setup()
    const arrival = await launch(context, 'EXPLORE_FLEET_TYPE', [probe])
    const second = await arriveAfterOneHour(context, [arrival])

    expect(await explore(context, second + HOUR)).toBe(3_600)
    expect(await explore(context, second + HOUR)).toBe(3_600)
  })

  it.each([
    [50, 1_800],
    [1_000, 36_000]
  ])('can be looted at %i%%, and the planet produces again', async (quality, production) => {
    const context = await setup(quality)
    const arrival = await launch(context, 'ATTACK_FLEET_TYPE', [ships(36)])
    const second = await arriveAfterOneHour(context, [arrival])

    const attack = await Fleet.findOne({ isReturning: true }).orFail()
    expect(attack.resources).toBe(production)
    const planet = await readTarget(context)
    expect(planet.resources).toBe(0)
    expect(planet.lastResourceProductionTime).toBe(second)

    expect(await explore(context, second + HOUR)).toBe(production)
  })

  it('counts once for all the arrivals of the same second', async () => {
    const context = await setup()
    const arrivals = [
      await launch(context, 'ATTACK_FLEET_TYPE', [ships(1)]),
      await launch(context, 'ATTACK_FLEET_TYPE', [ships(1)]),
      await launch(context, 'TRANSPORT_FLEET_TYPE', [ships(1)], 500),
      await launch(context, 'EXPLORE_FLEET_TYPE', [probe])
    ]
    const second = await arriveAfterOneHour(context, arrivals)
    await run(arrivals, second)

    // 1,800 produced + 500 deposited - 2,000 looted
    expect((await readTarget(context)).resources).toBe(300)
    expect(await lastReportedResources()).toBe(300)
  })

  it('is not duplicated when the transaction is repeated', async () => {
    const context = await setup()
    const arrival = await launch(context, 'ATTACK_FLEET_TYPE', [ships(1)])
    const spy = jest
      .spyOn(Message.prototype, 'save')
      .mockRejectedValueOnce(new Error('interrupted'))
    try {
      await expect(arriveAfterOneHour(context, [arrival])).rejects.toThrow('interrupted')
    } finally {
      spy.mockRestore()
    }
    expect((await readTarget(context)).resources).toBe(0)

    await arrive([arrival], NOW + HOUR)
    expect((await readTarget(context)).resources).toBe(800)
    expect((await Fleet.findOne({ isReturning: true }).orFail()).resources).toBe(1_000)
  })

  it('is kept with the deposit of a transport', async () => {
    const context = await setup()
    const transport = await launch(context, 'TRANSPORT_FLEET_TYPE', [ships(1)], 500)
    const second = await arriveAfterOneHour(context, [transport])

    expect(await explore(context, second)).toBe(2_300)
    expect(await explore(context, second + HOUR)).toBe(4_100)
  })

  it('keeps the fractions in frequent updates', async () => {
    const context = await setup(10)
    await Planet.updateOne({ _id: context.toPlanet._id }, { lastResourceProductionTime: NOW })
    for (let seconds = 1; seconds <= 15; seconds++) {
      await produceForNeutralPlanets([await readTarget(context)], NOW + seconds * 1_000)
    }
    // an earlier second changes nothing
    await produceForNeutralPlanets([await readTarget(context)], NOW)

    const planet = await readTarget(context)
    expect(planet.resources).toBeCloseTo(1.5)
    expect(planet.lastResourceProductionTime).toBe(NOW + 15_000)
  })
})

// The second quality is the one of Arrakis. In one hour, a planet of 1% produces 36.
describe.each([50, 1_000])('production of a planet of %i%% when the owner changes', (quality) => {
  const production = quality * 36

  it('applies the bonuses of the new owner only from the colonization', async () => {
    const context = await setup(quality)
    const arrival = await launch(context, 'COLONIZE_FLEET_TYPE', [ships(1), troops(1)])
    const second = await arriveAfterOneHour(context, [arrival])

    const planet = await readTarget(context)
    expect(planet.ownerId).toBe(context.playerId)
    expect(planet.resourceQuality).toBe(quality)
    expect(planet.resources).toBe(production)
    expect(planet.lastResourceProductionTime).toBe(second)
    // the quality is not a bonus for the other planets
    const { perks } = await Player.findById(context.playerId).orFail()
    expect(computedBonus(perks, 'RESOURCE_PRODUCTION_BONUS')).toBe(200)

    expect(await explore(context, second + HOUR)).toBe(production + 2 * production)
  })

  it('keeps the neutral production of the whole countdown after a conquest', async () => {
    const context = await setup(quality)
    const arrival = await launch(context, 'CONQUEST_FLEET_TYPE', [ships(1), troops(10)])
    const second = await arriveAfterOneHour(context, [arrival])
    const expiry = await tasks.findOne({ type: FINISH_CONQUEST_TASK_TYPE }).orFail()
    await run([expiry], expiry.executeTaskAt!)

    const planet = await readTarget(context)
    const neutralSeconds = (expiry.executeTaskAt! - second + HOUR) / 1_000
    expect(planet.ownerId).toBe(context.playerId)
    expect(planet.resourceQuality).toBe(quality)
    expect(planet.resources).toBe((neutralSeconds * quality) / 100)
    expect(planet.lastResourceProductionTime).toBe(expiry.executeTaskAt)
  })

  it('continues without the bonuses of the owner after abandoning the planet', async () => {
    const context = await setup(quality)
    const { playerId, toPlanet } = context
    await Planet.updateOne(
      { _id: toPlanet._id },
      { ownerId: playerId, lastResourceProductionTime: NOW }
    )
    await Player.updateOne({ _id: playerId }, { $push: { 'planets.colonies': toPlanet._id } })
    const abandonedAt = NOW + HOUR
    const order = createTask({
      type: ABANDON_PLANET_TASK_TYPE,
      data: { playerId, planetId: String(toPlanet._id) },
      executeTaskAt: abandonedAt
    })
    await run([await tasks.create(order)], abandonedAt)

    const planet = await readTarget(context)
    expect(planet.ownerId).toBeNull()
    expect(planet.resourceQuality).toBe(quality)
    expect(planet.resources).toBe(2 * production)
    expect(planet.lastResourceProductionTime).toBe(abandonedAt)

    expect(await explore(context, abandonedAt + HOUR)).toBe(2 * production + production)
  })
})
