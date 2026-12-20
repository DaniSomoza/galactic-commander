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
import { getFleetTestContext } from './helpers/fleetTestHelpers'
import PIRATE_FLEET_ATTACK_RESEARCH from '../assets/researches/pirates/pirate-fleet-attack-research'
import PIRATE_COMPUTING_RESEARCH from '../assets/researches/pirates/pirate-computing-research'
import isHeroAlreadyBuild from '../domain/units/isHeroAlreadyBuild'
import { testRaceTroopUnit } from './mocks/unitMocks'
import { PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'

const model = getTaskModel()
afterEach(() => {
  jest.restoreAllMocks()
})

async function setupResearch() {
  const { universe, player, fromPlanet } = await getFleetTestContext()
  const research = player.race.researches.find((r) => r.name === PIRATE_FLEET_ATTACK_RESEARCH.name)!
  const request = createStartResearchTask(
    universe._id.toString(),
    player._id.toString(),
    research._id.toString()
  )
  return { universe, player, fromPlanet, research, request }
}

it('defers external requests until their own production phase and never spends the same resources twice', async () => {
  const { universe, fromPlanet, request, research } = await setupResearch()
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
  await processTasks([trigger], universe)
  const late = (await model.findOne({ type: START_RESEARCH_TASK_TYPE }))!
  expect(late.status).toBe('PENDING')
  const duplicate = await model.create(request)
  await processTasks([duplicate, late], universe)
  expect((await model.findById(late._id))!.status).toBe('PROCESSED')
  expect((await model.findById(duplicate._id))!.errorCode).toBe('PLAYER_ALREADY_RESEARCHING')
  expect(await model.countDocuments({ type: FINISH_RESEARCH_TASK_TYPE })).toBe(1)
  expect((await PlanetModel.findById(fromPlanet._id))!.resources).toBeLessThan(
    research.resourceCost
  )
})

it('executes a committed queue continuation in the same second with its parent and correlation ID', async () => {
  const { universe, player, fromPlanet, request } = await setupResearch()
  await PlanetModel.updateOne({ _id: fromPlanet._id }, { resources: 1000000 })
  await PlayerModel.updateOne(
    { _id: player._id },
    { 'researches.queue': [PIRATE_COMPUTING_RESEARCH.name] }
  )
  const root = await model.create(request)
  await processTasks([root], universe)
  const finish = (await model.findOne({ parentTaskId: root._id.toString() }))!
  expect(finish.correlationId).toBe(root.correlationId)
  await processTasks([finish], universe)
  const next = (await model.findOne({ parentTaskId: finish._id.toString() }))!
  expect(next).toMatchObject({
    status: 'PROCESSED',
    correlationId: root.correlationId,
    processedAt: finish.executeTaskAt
  })
})

it('rejects unknown task types, versions and malformed IDs before loading a player', async () => {
  const { universe, request, fromPlanet } = await setupResearch()
  for (const [patch, code] of [
    [{ type: 'constructor' }, 'UNKNOWN_TASK'],
    [{ schemaVersion: 2 }, 'UNSUPPORTED_TASK_VERSION'],
    [{ data: { ...request.data, playerId: 'bad' } }, 'INVALID_TASK']
  ] as const) {
    const task = await model.create(request)
    await model.collection.updateOne({ _id: task._id }, { $set: patch })
    await processTasks([(await model.findById(task._id))!], universe)
    expect((await model.findById(task._id))!).toMatchObject({ status: 'ERROR', errorCode: code })
  }
  expect((await PlanetModel.findById(fromPlanet._id))!.lastResourceProductionTime).toBe(0)
})

it('logs a failed commit without payloads or a false success', async () => {
  const { universe, request } = await setupResearch()
  const task = await model.create(request)
  const log = jest.spyOn(logger, 'error')
  const info = jest.spyOn(logger, 'info')
  const failure = new Error('private@example.org')
  jest.spyOn(taskRepository, 'updatePendingTaskStatus').mockRejectedValueOnce(failure)
  await expect(processTasks([task], universe)).rejects.toThrow(failure)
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
  const valid = createStartBuildUnitsTask(id, id, id, id, 1)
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
