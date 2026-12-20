import mongoose from 'mongoose'

import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../infrastructure/mongodb/repositories/playerRepository'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import universeRepository from '../infrastructure/mongodb/repositories/universeRepository'
import { AVAILABLE_PLANET_TEST_1 } from './mocks/planetMocks'
import UNIVERSE_TEST_MOCK from './mocks/universeMocks'
import pirates from '../assets/races/pirates'
import processTasks from '../application/engine/processTasks'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import {
  ERROR_TASK_STATUS,
  ITask,
  NEW_PLAYER_TASK_TYPE,
  NewPlayerTaskType,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS
} from '../domain/types/ITask'
import { IBonus } from '../domain/types/IBonus'
import { IPlayer } from '../domain/types/IPlayer'
import calculateCurrentPlayerPopulation from '../domain/units/calculateCurrentPlayerPopulation'
import calculateCurrentPlayerEnergy from '../domain/units/calculateCurrentPlayerEnergy'
import calculateMaxPopulation from '../domain/units/calculateMaxPopulation'
import calculateMaxEnergy from '../domain/units/calculateMaxEnergy'

describe('process new player creation Task', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('process a new valid player (pirates race)', async () => {
    const universe = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)
    const universeId = universe!._id.toString()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
      universeId,
      data: {
        username: newPlayerUsername,
        email: newPlayerEmail,
        raceId: newPlayerRace!._id.toString()
      },

      status: PENDING_TASK_STATUS,
      isCancellable: false,

      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,

      history: [
        {
          taskStatus: PENDING_TASK_STATUS,
          updatedAt: new Date().getTime()
        }
      ],

      errorDetails: null
    }

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(newPlayerTask)

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername, universe!._id)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername, universeId)
    const principalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    expect(principalPlanet!.ownerId).toBeNull()
    expect(principalPlanet!.isPrincipal).toBe(false)
    expect(principalPlanet!.isExplored).toBe(false)
    expect(principalPlanet!.colonizedAt).toBe(AVAILABLE_PLANET_TEST_1.colonizedAt)
    expect(principalPlanet!.resources).toBe(AVAILABLE_PLANET_TEST_1.resources)
    expect(principalPlanet!.resourceQuality).toBe(AVAILABLE_PLANET_TEST_1.resourceQuality)
    expect(principalPlanet!.lastResourceProductionTime).toBe(
      AVAILABLE_PLANET_TEST_1.lastResourceProductionTime
    )

    // we process the task here
    await processTasks([task!], universe!)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      universe!._id,
      PROCESSED_TASK_STATUS
    )
    const createdPlayer = await playerRepository.findPlayerByUsername(
      newPlayerUsername,
      universe!._id.toString()
    )
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(universe?.lastProcessedTime)

    expect(createdPlayer!.user.username).toBe(task!.data.username)
    expect(createdPlayer!.user.email).toBe(task!.data.email)

    const playerRace = createdPlayer!.race

    expect(playerRace._id.toString()).toEqual(task!.data.raceId)

    const playerPrincipalPlanet = createdPlayer!.planets.principal
    const colonies = createdPlayer!.planets.colonies
    // TODO: implement planets explored
    // const playerPlanetsExplored = createdPlayer!.planets.explored

    expect(playerPrincipalPlanet._id).toEqual(newPrincipalPlanet!._id)
    expect(colonies.map((planet) => planet._id)).toEqual([newPrincipalPlanet!._id])
    // expect(playerPlanetsExplored.map((planet) => planet._id)).toEqual([newPrincipalPlanet!._id])
    const playerBonus = createdPlayer!.perks[0].bonus

    Object.keys(pirates.bonus).forEach((key) => {
      const bonusName = key as keyof IBonus
      expect(playerBonus[bonusName]).toEqual(playerRace.bonus[bonusName])
    })

    // TODO: implement points
    // expect(createdPlayer!.points).toEqual([])

    expect(createdPlayer!.researches.researched).toEqual([])
    expect(createdPlayer!.researches.activeResearch).toBeUndefined()

    expect(calculateCurrentPlayerPopulation(createdPlayer!, [], [])).toEqual(0)
    expect(calculateCurrentPlayerEnergy(createdPlayer!, [], [])).toEqual(0)

    const populationResearch = createdPlayer!.researches.researched.find(
      ({ research }) => research.isTroopsPopulationResearch
    )
    const currentPopulationLevel = populationResearch?.level || 0

    expect(calculateMaxPopulation(createdPlayer!.race, currentPopulationLevel)).toEqual(
      pirates.baseTroopsPopulation
    )

    const energyResearch = createdPlayer!.researches.researched.find(
      ({ research }) => research.isFleetEnergyResearch
    )
    const currentEnergyLevel = energyResearch?.level || 0

    expect(calculateMaxEnergy(createdPlayer!.race, currentEnergyLevel)).toEqual(
      pirates.baseFleetEnergy
    )

    expect(newPrincipalPlanet!.ownerId).toEqual(createdPlayer!._id.toString())
    expect(newPrincipalPlanet!.isPrincipal).toBe(true)
    expect(newPrincipalPlanet!.isExplored).toBe(true)
    expect(newPrincipalPlanet!.colonizedAt).toBe(universe?.lastProcessedTime)
    expect(newPrincipalPlanet!.resources).toBe(newPlayerRace!.baseResources)
    expect(newPrincipalPlanet!.resourceQuality).toBe(100)
    expect(newPrincipalPlanet!.lastResourceProductionTime).toBe(universe?.lastProcessedTime)
  })

  it('task error if no principal planet is available for the new player', async () => {
    const universe = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)
    const universeId = universe!._id.toString()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
      universeId,
      data: {
        username: newPlayerUsername,
        email: newPlayerEmail,
        raceId: newPlayerRace!._id.toString()
      },

      status: PENDING_TASK_STATUS,
      isCancellable: false,

      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,

      history: [
        {
          taskStatus: PENDING_TASK_STATUS,
          updatedAt: new Date().getTime()
        }
      ],

      errorDetails: null
    }

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(newPlayerTask)

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername, universe!._id)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername, universeId)

    jest.spyOn(planetRepository, 'findAvailablePrincipalPlanets').mockResolvedValue([])

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    // we process the invalid task here
    await processTasks([task!], universe!)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      universe!._id,
      ERROR_TASK_STATUS
    )

    const createdPlayer = await playerRepository.findPlayerByUsername(
      newPlayerUsername,
      universe!._id.toString()
    )

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(universe?.lastProcessedTime)
    expect(processedTask!.errorDetails).toBe('no principal planet available')

    expect(createdPlayer).toBeNull()
  })

  it('task error if invalid race', async () => {
    const universe = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)
    const universeId = universe!._id.toString()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
      universeId: universe!._id.toString(),
      data: {
        username: newPlayerUsername,
        email: newPlayerEmail,
        // invalid raceId
        raceId: new mongoose.Types.ObjectId().toString()
      },

      status: PENDING_TASK_STATUS,
      isCancellable: false,

      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,

      history: [
        {
          taskStatus: PENDING_TASK_STATUS,
          updatedAt: new Date().getTime()
        }
      ],

      errorDetails: null
    }

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(newPlayerTask)

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername, universe!._id)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername, universeId)
    const principalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    expect(principalPlanet!.ownerId).toBeNull()

    // we process the invalid task here
    await processTasks([task!], universe!)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      universe!._id,
      ERROR_TASK_STATUS
    )
    const createdPlayer = await playerRepository.findPlayerByUsername(
      newPlayerUsername,
      universe!._id.toString()
    )
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(universe?.lastProcessedTime)

    expect(processedTask!.errorDetails).toBe('invalid race')

    expect(createdPlayer).toBeNull()

    expect(newPrincipalPlanet!.ownerId).toBeNull()
  })

  it('task error if player already exists', async () => {
    const universe = await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name)
    const universeId = universe!._id.toString()

    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
      universeId,
      data: {
        username: 'invalid_test_username',
        email: newPlayerEmail,
        raceId: newPlayerRace!._id.toString()
      },

      status: PENDING_TASK_STATUS,
      isCancellable: false,

      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,

      history: [
        {
          taskStatus: PENDING_TASK_STATUS,
          updatedAt: new Date().getTime()
        }
      ],

      errorDetails: null
    }

    const taskModel = getTaskModel<NewPlayerTaskType>()
    await taskModel.create(newPlayerTask)

    const task = await taskRepository.findNewPlayerTaskByUsername(
      'invalid_test_username',
      universe!._id
    )
    const player = await playerRepository.findPlayerByUsername('invalid_test_username', universeId)
    const principalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    // we force a player already exists error
    const newPlayerData: IPlayer = {
      user: {
        username: 'invalid_test_username',
        email: newPlayerEmail
      },

      race: newPlayerRace!,
      universeId: universe!._id.toString(),

      planets: {
        principal: principalPlanet!,
        colonies: [principalPlanet!]
      },

      perks: [],

      researches: {
        researched: [],
        queue: []
      }
    }

    await PlayerModel.create(newPlayerData)

    // we process the invalid task here
    await processTasks([task!], universe!)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      'invalid_test_username',
      universe!._id,
      ERROR_TASK_STATUS
    )
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(universe?.lastProcessedTime)
    expect(processedTask!.errorDetails).toBe('player already created')

    expect(newPrincipalPlanet!.ownerId).toBeNull()
  })
})
