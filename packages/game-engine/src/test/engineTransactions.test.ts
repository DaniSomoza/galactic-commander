import processTasks from '../application/engine/processTasks'
import GameEngineError from '../domain/errors/GameEngineError'
import FLEET_ERRORS from '../domain/errors/fleetErrors'
import RESEARCH_ERRORS from '../domain/errors/researchErrors'
import BUILD_UNITS_ERRORS from '../domain/errors/buildUnitsErrors'
import { TASK_HANDLER } from '../application/tasks/taskRegistry'
import createStartResearchTask from '../application/tasks/factories/createStartResearchTask'
import createStartBuildUnitsTask from '../application/tasks/factories/createStartBuildUnitsTask'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import MessageModel from '../infrastructure/mongodb/models/MessageModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import unitRepository from '../infrastructure/mongodb/repositories/unitRepository'
import universeRepository from '../infrastructure/mongodb/repositories/universeRepository'
import PIRATE_COMPUTING_RESEARCH from '../assets/researches/pirates/pirate-computing-research'
import PIRATE_FLEET_ATTACK_RESEARCH from '../assets/researches/pirates/pirate-fleet-attack-research'
import {
  ERROR_TASK_STATUS,
  FINISH_FLEET_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  START_BUILD_UNITS_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  StartBuildUnitsTaskData,
  StartBuildUnitsTaskType,
  StartResearchTaskData,
  StartResearchTaskType
} from '../domain/types/ITask'
import { FLEET_ERROR_MESSAGE_TYPE } from '../domain/types/IMessage'
import { testRaceProbeUnit, testRaceTroopUnit } from './mocks/unitMocks'
import { PLAYER_TEST_1_PIRATE } from './mocks/playerMocks'
import UNIVERSE_TEST_MOCK from './mocks/universeMocks'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'

const originalNewPlayerHandler = TASK_HANDLER[NEW_PLAYER_TASK_TYPE]

describe('engine transactions', () => {
  afterEach(() => {
    TASK_HANDLER[NEW_PLAYER_TASK_TYPE] = originalNewPlayerHandler
    jest.restoreAllMocks()
  })

  describe('task handlers', () => {
    it('only considers available home planets in the locked universe', async () => {
      const { universe, toPlanet } = await getFleetTestContext()
      const other = await PlanetModel.create({
        ...toPlanet.toObject(),
        _id: undefined,
        universeId: 'other'
      })
      const candidates = await planetRepository.findAvailablePrincipalPlanets(
        universe._id.toString()
      )
      expect(candidates.map((p) => p._id)).toContainEqual(toPlanet._id)
      expect(candidates.map((p) => p._id)).not.toContainEqual(other._id)
    })

    it('only credits units for the finish task linked to the active build', async () => {
      const { universe, player, fromPlanet } = await getFleetTestContext()
      const probe = (await unitRepository.findUnits()).find(
        (u) => u.name === testRaceProbeUnit.name
      )!
      const start = await taskRepository.createStartBuildUnitsTask(
        createStartBuildUnitsTask(
          universe._id.toString(),
          player._id.toString(),
          fromPlanet._id.toString(),
          probe._id.toString(),
          1
        )
      )
      await processTestTasks([start], universe)
      const model = getTaskModel()
      const finish = (await model.findOne({ type: FINISH_BUILD_UNITS_TASK_TYPE }))!
      expect(finish).toBeTruthy()
      const duplicate = await model.create({ ...finish.toObject(), _id: undefined })
      await processTestTasks([duplicate, finish], universe)
      expect((await taskRepository.findTaskById(duplicate._id))!.status).toBe(ERROR_TASK_STATUS)
      expect((await taskRepository.findTaskById(finish._id))!.status).toBe(PROCESSED_TASK_STATUS)
      const inventory = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )
      expect(inventory!.units[0].amount).toBe(1)
    })

    it('rolls back the changes of a handler that fails after writing', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!

      TASK_HANDLER[NEW_PLAYER_TASK_TYPE] = {
        ...originalNewPlayerHandler,
        handler: async () => {
          await MessageModel.create(createTestMessage(universe._id.toString()))
          throw new GameEngineError('INVALID_RACE')
        }
      }

      const task = await createNewPlayerTestTask(universe._id.toString())

      await processTasks([task], universe)

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid race')
      expect(await MessageModel.countDocuments({})).toBe(0)
    })

    it('does not remove the units from the planet if the fleet can not be saved', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet } = context

      await addUnitsToPlanet(player, fromPlanet, [{ unitName: testRaceProbeUnit.name, amount: 3 }])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      // the fleet is the last document saved by the start fleet handler
      jest
        .spyOn(FleetModel.prototype, 'save')
        .mockRejectedValueOnce(new Error('test fleet save error'))

      await expect(processTestTasks([task], universe)).rejects.toThrow('test fleet save error')

      const pending = await taskRepository.findTaskById(task._id)
      expect(pending!.status).toBe(PENDING_TASK_STATUS)
      expect(pending!.errorDetails).toBeNull()

      // the units are still in the planet
      const unitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )
      expect(unitsInThePlanet!.units[0].amount).toBe(3)

      // no fleet and no finish fleet task
      expect(await fleetRepository.findFleetsByPlayerId(player._id.toString())).toHaveLength(0)
      expect(await getTaskModel().countDocuments({ type: FINISH_FLEET_TASK_TYPE })).toBe(0)

      expect(await MessageModel.countDocuments({})).toBe(0)
      await processTestTasks([task], universe)
      expect((await taskRepository.findTaskById(task._id))!.status).toBe(PROCESSED_TASK_STATUS)
      expect(await fleetRepository.findFleetsByPlayerId(player._id.toString())).toHaveLength(1)
      expect(await getTaskModel().countDocuments({ type: FINISH_FLEET_TASK_TYPE })).toBe(1)
      const remaining = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )
      expect(remaining!.units[0].amount).toBe(2)
    })

    it('rolls back the changes of a task that is not pending anymore', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!

      const handler = jest.fn(async () => {
        await MessageModel.create(createTestMessage(universe._id.toString()))
        return []
      })
      TASK_HANDLER[NEW_PLAYER_TASK_TYPE] = { ...originalNewPlayerHandler, handler }

      jest.spyOn(console, 'warn').mockImplementation(() => {})

      const task = await createNewPlayerTestTask(universe._id.toString())

      // another engine cycle processed the task (the task in memory is stale)
      await getTaskModel().updateOne({ _id: task._id }, { status: PROCESSED_TASK_STATUS })

      await processTasks([task], universe)

      expect(handler).toHaveBeenCalled()

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
      expect(processedTask!.history).toHaveLength(1)
      expect(processedTask!.errorDetails).toBeNull()
      expect(await MessageModel.countDocuments({})).toBe(0)
    })

    it('does not store the error of a task that is not pending anymore', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!

      const onError = jest.fn(async () =>
        MessageModel.create(createTestMessage(universe._id.toString()))
      )
      TASK_HANDLER[NEW_PLAYER_TASK_TYPE] = {
        ...originalNewPlayerHandler,
        handler: async () => {
          throw new GameEngineError('INVALID_RACE')
        },
        onError
      }

      jest.spyOn(console, 'warn').mockImplementation(() => {})

      const task = await createNewPlayerTestTask(universe._id.toString())

      await getTaskModel().updateOne({ _id: task._id }, { status: PROCESSED_TASK_STATUS })

      await processTasks([task], universe)

      expect(onError).toHaveBeenCalled()

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
      expect(processedTask!.errorDetails).toBeNull()
      expect(await MessageModel.countDocuments({})).toBe(0)
    })

    it('retries a failed error handler without losing or duplicating its message', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!

      let fail = true
      TASK_HANDLER[NEW_PLAYER_TASK_TYPE] = {
        ...originalNewPlayerHandler,
        handler: async () => {
          throw new GameEngineError('INVALID_RACE')
        },
        onError: async () => {
          const message = await MessageModel.create(createTestMessage(universe._id.toString()))
          if (fail) {
            throw new Error('test error handler error')
          }
          return message
        }
      }
      const task = await createNewPlayerTestTask(universe._id.toString())
      await expect(processTasks([task], universe)).rejects.toThrow('test error handler error')
      expect((await taskRepository.findTaskById(task._id))!.status).toBe(PENDING_TASK_STATUS)
      expect(await MessageModel.countDocuments({})).toBe(0)

      fail = false
      await processTasks([task], universe)
      const processedTask = await taskRepository.findTaskById(task._id)
      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid race')
      expect(await MessageModel.countDocuments({})).toBe(1)
    })

    it('processes the tasks of the same second one by one', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet } = context

      await addUnitsToPlanet(player, fromPlanet, [{ unitName: testRaceProbeUnit.name, amount: 1 }])

      // two fleets with the only probe of the planet
      const task1 = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])
      const task2 = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task1, task2], universe)

      const processedTask1 = await taskRepository.findTaskById(task1._id)
      const processedTask2 = await taskRepository.findTaskById(task2._id)

      expect(processedTask1!.status).toBe(PROCESSED_TASK_STATUS)
      // the second task sees the changes of the first one (no fleet slots or units left)
      expect(processedTask2!.status).toBe(ERROR_TASK_STATUS)
      expect([
        FLEET_ERRORS.NO_FLEET_SLOTS_AVAILABLE,
        FLEET_ERRORS.INVALID_UNITS_IN_THE_PLANET
      ]).toContain(processedTask2!.errorDetails)
      expect(await fleetRepository.findFleetsByPlayerId(player._id.toString())).toHaveLength(1)

      const unitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )
      expect(unitsInThePlanet!.units).toHaveLength(0)
    })
  })

  describe('queues continue when a task fails', () => {
    it('starts the next research of the queue if there are no resources', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
      const player = (await playerRepository.findPlayerByUsername(
        PLAYER_TEST_1_PIRATE.user.username,
        universe._id.toString()
      ))!

      await PlanetModel.updateOne({ _id: player.planets.principal._id }, { resources: 0 })
      await PlayerModel.updateOne(
        { _id: player._id },
        { 'researches.queue': [PIRATE_COMPUTING_RESEARCH.name] }
      )

      const research = player.race.researches.find(
        ({ name }) => name === PIRATE_FLEET_ATTACK_RESEARCH.name
      )!
      const nextResearch = player.race.researches.find(
        ({ name }) => name === PIRATE_COMPUTING_RESEARCH.name
      )!

      const task = await getTaskModel<StartResearchTaskType>().create(
        createStartResearchTask(
          universe._id.toString(),
          player._id.toString(),
          research._id.toString()
        )
      )

      await processTasks([task], universe)

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe(RESEARCH_ERRORS.NO_RESOURCES_AVAILABLE)

      const updatedPlayer = await playerRepository.findPlayerById(player._id.toString())
      expect(updatedPlayer!.researches.queue).toHaveLength(0)

      const nextTasks = await getTaskModel().find({
        type: START_RESEARCH_TASK_TYPE,
        status: PENDING_TASK_STATUS
      })
      expect(nextTasks).toHaveLength(1)
      expect((nextTasks[0].data as StartResearchTaskData).researchId).toBe(
        nextResearch._id.toString()
      )
    })

    it('does not continue the research queue for other errors', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
      const player = (await playerRepository.findPlayerByUsername(
        PLAYER_TEST_1_PIRATE.user.username,
        universe._id.toString()
      ))!

      await PlayerModel.updateOne(
        { _id: player._id },
        { 'researches.queue': [PIRATE_COMPUTING_RESEARCH.name] }
      )

      // invalid research
      const task = await getTaskModel<StartResearchTaskType>().create(
        createStartResearchTask(
          universe._id.toString(),
          player._id.toString(),
          player._id.toString()
        )
      )

      await processTasks([task], universe)

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.errorDetails).toBe(RESEARCH_ERRORS.INVALID_RESEARCH)

      const updatedPlayer = await playerRepository.findPlayerById(player._id.toString())
      expect(updatedPlayer!.researches.queue).toEqual([PIRATE_COMPUTING_RESEARCH.name])
      expect(await getTaskModel().countDocuments({ status: PENDING_TASK_STATUS })).toBe(0)
    })

    it('starts the next units of the build queue if the units can not be built', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
      const player = (await playerRepository.findPlayerByUsername(
        PLAYER_TEST_1_PIRATE.user.username,
        universe._id.toString()
      ))!
      const planetId = player.planets.principal._id

      await PlanetModel.updateOne(
        { _id: planetId },
        { 'unitBuild.troops.queue': [{ unitName: testRaceProbeUnit.name, amount: 2 }] }
      )

      const units = await unitRepository.findUnits()
      const troopUnit = units.find(({ name }) => name === testRaceTroopUnit.name)!
      const probeUnit = units.find(({ name }) => name === testRaceProbeUnit.name)!

      // the player does not have the researches required by the troop unit
      const task = await getTaskModel<StartBuildUnitsTaskType>().create(
        createStartBuildUnitsTask(
          universe._id.toString(),
          player._id.toString(),
          planetId.toString(),
          troopUnit._id.toString(),
          1
        )
      )

      await processTasks([task], universe)

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe(BUILD_UNITS_ERRORS.UNIT_NOT_AVAILABLE)

      const planet = await planetRepository.findPlanetById(planetId.toString())
      expect(planet!.unitBuild.troops.queue).toHaveLength(0)

      const nextTasks = await getTaskModel().find({
        type: START_BUILD_UNITS_TASK_TYPE,
        status: PENDING_TASK_STATUS
      })
      expect(nextTasks).toHaveLength(1)

      const nextTaskData = nextTasks[0].data as StartBuildUnitsTaskData
      expect(nextTaskData.planetId).toBe(planetId.toString())
      expect(nextTaskData.build.unitId).toBe(probeUnit._id.toString())
      expect(nextTaskData.build.amount).toBe(2)
    })

    it('does not continue the build queue for other errors', async () => {
      const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
      const player = (await playerRepository.findPlayerByUsername(
        PLAYER_TEST_1_PIRATE.user.username,
        universe._id.toString()
      ))!
      const planetId = player.planets.principal._id

      await PlanetModel.updateOne(
        { _id: planetId },
        { 'unitBuild.troops.queue': [{ unitName: testRaceProbeUnit.name, amount: 2 }] }
      )

      // invalid unit
      const task = await getTaskModel<StartBuildUnitsTaskType>().create(
        createStartBuildUnitsTask(
          universe._id.toString(),
          player._id.toString(),
          planetId.toString(),
          player._id.toString(),
          1
        )
      )

      await processTasks([task], universe)

      const processedTask = await taskRepository.findTaskById(task._id)

      expect(processedTask!.errorDetails).toBe(BUILD_UNITS_ERRORS.INVALID_UNIT)

      const planet = await planetRepository.findPlanetById(planetId.toString())
      expect(planet!.unitBuild.troops.queue).toHaveLength(1)
      expect(await getTaskModel().countDocuments({ status: PENDING_TASK_STATUS })).toBe(0)
    })
  })
})

async function createNewPlayerTestTask(universeId: string) {
  const newPlayerTask: ITask<NewPlayerTaskType> = {
    type: NEW_PLAYER_TASK_TYPE,
    universeId,
    data: {
      username: 'transaction_test',
      email: 'transaction_test@email.com',
      raceId: '000000000000000000000001'
    },
    status: PENDING_TASK_STATUS,
    isCancellable: false,
    executeTaskAt: null,
    processedAt: null,
    processingDuration: null,
    history: [{ taskStatus: PENDING_TASK_STATUS, updatedAt: new Date().getTime() }],
    errorDetails: null
  }

  const task = await getTaskModel<NewPlayerTaskType>().create(newPlayerTask)

  return task
}

function createTestMessage(universeId: string) {
  return {
    playerId: 'test-player',
    universeId,
    type: FLEET_ERROR_MESSAGE_TYPE as typeof FLEET_ERROR_MESSAGE_TYPE,
    isRead: false,
    createdAt: 0,
    data: {}
  }
}
