import runInTransaction from '../infrastructure/mongodb/runInTransaction'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import processResourceProduction, {
  produceForPlayers
} from '../application/engine/processResourceProduction'
import completionTime from '../domain/tasks/completionTime'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import ResearchModel from '../infrastructure/mongodb/models/ResearchModel'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import processTasks from '../application/engine/processTasks'
import createStartResearchTask from '../application/tasks/factories/createStartResearchTask'
import { taskOrder, TASK_HANDLER } from '../application/tasks/taskRegistry'
import { validateTask, schemas } from '../domain/tasks/taskValidation'
import {
  FINISH_RESEARCH_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  NEW_PLAYER_TASK_TYPE
} from '../domain/types/ITask'
import { logger, taskContext, failureContext } from '../infrastructure/logging/engineLogger'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import {
  getFleetTestContext,
  addUnitsToPlanet,
  createStartFleetTestTask
} from './helpers/fleetTestHelpers'
import PIRATE_FLEET_ATTACK_RESEARCH from '../assets/researches/pirates/pirate-fleet-attack-research'
import PIRATE_COMPUTING_RESEARCH from '../assets/researches/pirates/pirate-computing-research'
import isHeroAlreadyBuild from '../domain/units/isHeroAlreadyBuild'
import { testRaceTroopUnit, testRaceProbeUnit } from './mocks/unitMocks'
import { PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'

const model = getTaskModel()
afterEach(() => {
  jest.restoreAllMocks()
})

async function setupResearch() {
  const { state, player, fromPlanet } = await getFleetTestContext()
  const research = player.race.researches.find((r) => r.name === PIRATE_FLEET_ATTACK_RESEARCH.name)!
  const request = createStartResearchTask(player._id.toString(), research._id.toString())
  return { state, player, fromPlanet, research, request }
}

it('produces once per owner, even on retry or when another colony list is stale', async () => {
  const { player, fromPlanet, toPlanet } = await getFleetTestContext()
  const other = await PlayerModel.create({
    user: { username: 'other', email: 'other@example.org' },
    race: player.race._id,
    planets: { principal: toPlanet._id, colonies: [toPlanet._id] },
    perks: [
      {
        type: 'Research',
        sourceId: 'production',
        sourceName: 'production',
        bonus: { RESOURCE_PRODUCTION_BONUS: 50 }
      }
    ]
  })
  await PlayerModel.updateOne({ _id: player._id }, { $push: { 'planets.colonies': toPlanet._id } })
  await PlanetModel.updateOne({ _id: toPlanet._id }, { ownerId: String(other._id) })
  const planets = { _id: { $in: [fromPlanet._id, toPlanet._id] } }
  await PlanetModel.updateMany(planets, {
    lastResourceProductionTime: 0,
    resources: 100,
    resourceQuality: 100
  })
  const requests = await Promise.all(
    [player, player, other].map((p) =>
      model.create(createStartResearchTask(String(p._id), String(player.race.researches[0]._id)))
    )
  )
  const transactions = jest.fn()
  function transact<T>(work: () => Promise<T>) {
    transactions()
    return runInTransaction(work)
  }
  const writes = jest.spyOn(PlanetModel, 'bulkWrite')
  await processResourceProduction(requests, 10000, transact)
  expect(transactions).toHaveBeenCalledTimes(1)
  await processResourceProduction(requests, 10000, transact)
  await processResourceProduction(requests, 9000, transact)
  expect(writes).toHaveBeenCalledTimes(1)
  expect(await PlanetModel.findById(fromPlanet._id)).toMatchObject({
    resources: 110,
    lastResourceProductionTime: 10000
  })
  expect(await PlanetModel.findById(toPlanet._id)).toMatchObject({
    resources: 115,
    lastResourceProductionTime: 10000
  })
})

it('commits production for all colonies together and rolls back the entire bulk write', async () => {
  const { player, fromPlanet, toPlanet } = await getFleetTestContext()
  const ownerId = String(player._id)
  const colonies = { _id: { $in: [fromPlanet._id, toPlanet._id] } }
  await PlanetModel.updateMany(colonies, { ownerId, lastResourceProductionTime: 0 })
  await PlayerModel.updateOne(
    { _id: player._id },
    { $addToSet: { 'planets.colonies': toPlanet._id } }
  )
  const writes = jest.spyOn(PlanetModel, 'bulkWrite')
  await expect(
    runInTransaction(async () => {
      await produceForPlayers([ownerId], 10000)
      throw new Error('rollback')
    })
  ).rejects.toThrow('rollback')
  expect(writes).toHaveBeenCalledTimes(1)
  expect(await PlanetModel.countDocuments({ ...colonies, lastResourceProductionTime: 0 })).toBe(2)
  await runInTransaction(() => produceForPlayers([ownerId], 10000))
  expect(await PlanetModel.countDocuments({ ...colonies, lastResourceProductionTime: 10000 })).toBe(
    2
  )
})

it('shares race definitions within a batch and reloads them for the next one', async () => {
  const { state, request } = await setupResearch()
  const reads = jest.spyOn(raceRepository, 'findRaces')
  await processTasks([await model.create(request), await model.create(request)], state)
  expect(reads).toHaveBeenCalledTimes(1)
  await processTasks([await model.create(request)], state)
  expect(reads).toHaveBeenCalledTimes(2)
})

it('defers external requests until their own production phase and never spends the same resources twice', async () => {
  const { state, fromPlanet, request, research } = await setupResearch()
  await PlanetModel.updateOne(
    { _id: fromPlanet._id },
    { resources: research.resourceCost - 1, lastResourceProductionTime: 0 }
  )
  const trigger = await model.create({
    ...request,
    type: NEW_PLAYER_TASK_TYPE,
    data: { raceId: research._id.toString(), username: 'other', email: 'other@example.org' }
  })
  jest.spyOn(TASK_HANDLER[NEW_PLAYER_TASK_TYPE], 'handler').mockImplementationOnce(async () => {
    await model.create(request)
    return []
  })
  await processTasks([trigger], state)
  const late = (await model.findOne({ type: START_RESEARCH_TASK_TYPE }))!
  expect(late.status).toBe('PENDING')
  const duplicate = await model.create(request)
  await processTasks([duplicate, late], state)
  expect((await model.findById(late._id))!.status).toBe('PROCESSED')
  expect((await model.findById(duplicate._id))!.errorCode).toBe('PLAYER_ALREADY_RESEARCHING')
  expect(await model.countDocuments({ type: FINISH_RESEARCH_TASK_TYPE })).toBe(1)
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBeLessThan(
    research.resourceCost
  )
})

it('executes a committed queue continuation in the same second with its parent and correlation ID', async () => {
  const { state, player, fromPlanet, request } = await setupResearch()
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 1000000 })
  await PlayerModel.updateOne(
    { _id: player._id },
    { 'researches.queue': [PIRATE_COMPUTING_RESEARCH.name] }
  )
  const root = await model.create(request)
  await processTasks([root], state)
  const finish = (await model.findOne({ parentTaskId: root._id.toString() }))!
  expect(finish.correlationId).toBe(root.correlationId)
  await processTasks([finish], state)
  const next = (await model.findOne({ parentTaskId: finish._id.toString() }))!
  expect(next).toMatchObject({
    status: 'PROCESSED',
    correlationId: root.correlationId,
    processedAt: finish.executeTaskAt
  })
})

it('rejects unknown task types, versions and malformed IDs before loading a player', async () => {
  const { state, request, fromPlanet } = await setupResearch()
  for (const [patch, code] of [
    [{ type: 'constructor' }, 'UNKNOWN_TASK'],
    [{ schemaVersion: 2 }, 'UNSUPPORTED_TASK_VERSION'],
    [{ data: { ...request.data, playerId: 'bad' } }, 'INVALID_TASK']
  ] as const) {
    const task = await model.create(request)
    await model.collection.updateOne({ _id: task._id }, { $set: patch })
    await processTasks([(await model.findById(task._id))!], state)
    expect((await model.findById(task._id))!).toMatchObject({ status: 'ERROR', errorCode: code })
  }
  expect((await PlanetModel.findById(fromPlanet._id))!.lastResourceProductionTime).toBe(0)
})

it('logs a failed commit without payloads or a false success', async () => {
  const { state, request } = await setupResearch()
  const task = await model.create(request)
  const log = jest.spyOn(logger, 'error')
  const info = jest.spyOn(logger, 'info')
  const failure = new Error('private@example.org')
  jest.spyOn(taskRepository, 'updatePendingTaskStatus').mockRejectedValueOnce(failure)
  await expect(processTasks([task], state)).rejects.toThrow(failure)
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({
      event: 'task_failed',
      stage: 'status',
      taskId: task._id.toString(),
      correlationId: request.correlationId
    })
  )
  expect(info).not.toHaveBeenCalled()
  expect(JSON.stringify([taskContext(task, 1000), failureContext(failure)])).not.toMatch(
    /private@|researchId|password/
  )
  expect(await model.countDocuments({ parentTaskId: task._id.toString() })).toBe(0)
})

it('uses a complete priority registry and validates build quantities without coercion', async () => {
  expect([...taskOrder].sort()).toEqual(Object.keys(schemas).sort())
  expect(taskOrder.indexOf(FINISH_RESEARCH_TASK_TYPE)).toBeLessThan(
    taskOrder.indexOf(START_RESEARCH_TASK_TYPE)
  )
  const id = '000000000000000000000001'
  const valid = createStartBuildUnitsTask(id, id, id, 1)
  for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    expect(
      validateTask({ ...valid, data: { ...valid.data, build: { unitId: id, amount } } })?.code
    ).toBe('INVALID_TASK')
  }
})

it('checks the requested hero across stationed, travelling and in-progress units', () => {
  const hero = { name: 'hero', isHero: true }
  const other = { units: [{ unit: testRaceTroopUnit, amount: 1 }] }
  const present = { units: [{ unit: hero, amount: 1 }] }
  expect(isHeroAlreadyBuild(hero, [other])).toBe(false)
  expect(isHeroAlreadyBuild(hero, [present])).toBe(true)
  expect(isHeroAlreadyBuild(hero, [], [present])).toBe(true)
  const planet = structuredClone(PRINCIPAL_PLANET_TEST_1)
  planet.unitBuild.troops.activeBuild = {
    unitId: '1',
    unitName: 'hero',
    unitType: 'TROOP',
    amount: 1,
    energy: 0,
    resourceCost: 10,
    executeTaskAt: 1000,
    taskId: '2'
  }
  expect(isHeroAlreadyBuild(hero, [], [], [planet])).toBe(true)
})
async function setupBuild() {
  const { state, player, fromPlanet } = await getFleetTestContext()
  const unit = player.race.units.find((item) => item.name === testRaceProbeUnit.name)!
  await PlanetModel.updateOne(
    { _id: fromPlanet._id },
    { resources: 1000000, lastResourceProductionTime: state.lastProcessedTime }
  )
  const request = createStartBuildUnitsTask(
    player._id.toString(),
    fromPlanet._id.toString(),
    unit._id.toString(),
    1
  )
  return { state, fromPlanet, request, unit }
}

async function childOf(parent: { _id: { toString(): string } }) {
  const child = await model.findOne({ parentTaskId: parent._id.toString() })
  expect(child).toBeTruthy()
  return child!
}

it('restores a displaced research at the front and resumes it after the external order', async () => {
  const { state, player, fromPlanet, request, research } = await setupResearch()
  const queue = [PIRATE_COMPUTING_RESEARCH.name, research.name]
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 1000000 })
  await PlayerModel.updateOne({ _id: player._id }, { 'researches.queue': queue })
  const root = await model.create(request)
  await processTasks([root], state)
  const finish = await childOf(root)
  const external = await model.create({ ...request, executeTaskAt: finish.executeTaskAt })
  await processTasks([finish, external], state)
  expect(await childOf(finish)).toMatchObject({
    fromQueue: true,
    errorCode: 'PLAYER_ALREADY_RESEARCHING'
  })
  expect((await PlayerModel.findById(player._id))!.researches.queue).toEqual(queue)
  const end = await childOf(external)
  await processTasks([end], state)
  expect(await childOf(end)).toMatchObject({
    status: 'PROCESSED',
    data: { researchId: player.race.researches.find((r) => r.name === queue[0])!._id.toString() }
  })
  expect((await PlayerModel.findById(player._id))!.researches.queue).toEqual(queue.slice(1))
})

it('restores the original build amount and order only for a queued start', async () => {
  const { state, fromPlanet, request, unit } = await setupBuild()
  const queue = [2, 3].map((amount) => ({ unitName: unit.name, amount }))
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { 'unitBuild.spaceships.queue': queue })
  const root = await model.create(request)
  await processTasks([root], state)
  const finish = await childOf(root)
  const external = await model.create({ ...request, executeTaskAt: finish.executeTaskAt })
  const duplicate = await model.create({ ...request, executeTaskAt: finish.executeTaskAt })
  await processTasks([finish, external, duplicate], state)
  expect(await childOf(finish)).toMatchObject({
    fromQueue: true,
    errorCode: 'ALREADY_BUILDING_SPACESHIPS'
  })
  expect((await PlanetModel.findById(fromPlanet._id))!.unitBuild.spaceships.queue).toMatchObject(
    queue
  )
  const end = await childOf(external)
  await processTasks([end], state)
  expect(await childOf(end)).toMatchObject({ status: 'PROCESSED', data: { build: { amount: 2 } } })
  expect((await PlanetModel.findById(fromPlanet._id))!.unitBuild.spaceships.queue).toMatchObject(
    queue.slice(1)
  )
})

it('rejects a stationary probe without spending it or blocking later orders', async () => {
  const context = await getFleetTestContext()
  const { player, fromPlanet, state } = context
  const units = [{ unitName: testRaceProbeUnit.name, amount: 1 }]
  const stationed = await addUnitsToPlanet(player, fromPlanet, units)
  const task = await createStartFleetTestTask(context, units)
  await UnitModel.updateOne({ name: testRaceProbeUnit.name }, { 'stats.speed': 0 })
  const { request } = await setupResearch()
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 1000000 })
  const later = await model.create({ ...request, executeTaskAt: state.lastProcessedTime + 1000 })
  await processTasks([task, later], state)
  expect(await model.findById(task._id)).toMatchObject({
    status: 'ERROR',
    errorCode: 'INVALID_FLEET_SPEED'
  })
  expect(await model.findById(later._id)).toMatchObject({ status: 'PROCESSED' })
  expect(await model.countDocuments({ parentTaskId: task._id.toString() })).toBe(0)
  expect((await PlayerUnitsModel.findById(stationed._id))!.units[0].amount).toBe(1)
})

it('rejects invalid build and research times before spending resources', async () => {
  const { state, fromPlanet, unit, request } = await setupBuild()
  const { research, request: researchRequest } = await setupResearch()
  await UnitModel.updateOne({ _id: unit._id }, { buildBaseTime: Number.MAX_SAFE_INTEGER })
  await ResearchModel.updateOne({ _id: research._id }, { initialTime: -1 })
  const build = await model.create(request)
  const start = await model.create(researchRequest)
  await processTasks([build, start], state)
  expect(await model.findById(build._id)).toMatchObject({
    status: 'ERROR',
    errorCode: 'INVALID_BUILD_DURATION'
  })
  expect(await model.findById(start._id)).toMatchObject({
    status: 'ERROR',
    errorCode: 'INVALID_RESEARCH_DURATION'
  })
  expect(await model.countDocuments({ status: 'PENDING' })).toBe(0)
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBe(1000000)
})

it('restores an API queue start without a parent but leaves direct orders out of the queue', async () => {
  const { state, player, fromPlanet, request, research } = await setupResearch()
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 1000000 })
  const first = await model.create(request)
  const direct = await model.create(request)
  const queued = await model.create({ ...request, fromQueue: true })
  await processTasks([first, direct, queued], state)
  expect((await PlayerModel.findById(player._id))!.researches.queue).toEqual([research.name])
  expect(await model.findById(direct._id)).toMatchObject({
    errorCode: 'PLAYER_ALREADY_RESEARCHING'
  })
  expect(await model.findById(queued._id)).toMatchObject({
    errorCode: 'PLAYER_ALREADY_RESEARCHING'
  })
})

it('checks calculated times before rounding and preserves valid same-second completions', () => {
  for (const duration of [Infinity, NaN, -1, Number.MAX_SAFE_INTEGER]) {
    expect(() => completionTime(1000, duration, 'INVALID_FLEET_DURATION')).toThrow(
      'invalid fleet duration'
    )
  }
  expect(completionTime(1000, 0, 'INVALID_FLEET_DURATION')).toBe(1000)
  expect(completionTime(1000, 1234.5, 'INVALID_BUILD_DURATION')).toBe(2000)
})
