import mongoose from 'mongoose'

import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../infrastructure/mongodb/repositories/playerRepository'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import engineRepository from '../infrastructure/mongodb/repositories/engineRepository'
import { AVAILABLE_PLANET_TEST_1 } from './mocks/planetMocks'
import pirates from '../assets/races/pirates'
import races from '../assets/races/races'
import { produceForPlayers } from '../application/engine/processResourceProduction'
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

const playableRaces = races
  .filter(({ isAvailable }) => isAvailable !== false)
  .map(({ name }) => name)

describe('process new player creation Task', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('enforces one player per username in MongoDB', async () => {
    await PlayerModel.init()
    const player = await PlayerModel.findOne().orFail()
    await expect(
      PlayerModel.create({ ...player.toObject(), _id: undefined })
    ).rejects.toMatchObject({
      code: 11000,
      keyPattern: { 'user.username': 1 }
    })
  })

  // a perk without its bonus stopped the engine for all the players
  it.each(playableRaces)('produces resources for a new player: %s', async (name) => {
    const state = await engineRepository.getState()
    const race = await raceRepository.findRaceByName(name)
    const username = 'new_race_player'

    const task = await getTaskModel<NewPlayerTaskType>().create({
      type: NEW_PLAYER_TASK_TYPE,
      data: { username, email: 'new_race_player@example.com', raceId: race!._id.toString() },
      status: PENDING_TASK_STATUS,
      isCancellable: false,
      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,
      history: [],
      errorDetails: null
    })
    await processTasks([task], state)

    const player = await playerRepository.findPlayerByUsername(username)
    const { _id, resources, lastResourceProductionTime } = player!.planets.principal
    await produceForPlayers([player!._id.toString()], lastResourceProductionTime + 10_000)

    const planet = await planetRepository.findPlanetById(_id.toString())
    expect(planet!.resources).toBe(resources + 10)
  })

  it('process a new valid player (pirates race)', async () => {
    const state = await engineRepository.getState()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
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

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername)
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
    await processTasks([task!], state)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      PROCESSED_TASK_STATUS
    )
    const createdPlayer = await playerRepository.findPlayerByUsername(newPlayerUsername)
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(state.lastProcessedTime)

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
    expect(newPrincipalPlanet!.colonizedAt).toBe(state.lastProcessedTime)
    expect(newPrincipalPlanet!.resources).toBe(newPlayerRace!.baseResources)
    expect(newPrincipalPlanet!.resourceQuality).toBe(100)
    expect(newPrincipalPlanet!.lastResourceProductionTime).toBe(state.lastProcessedTime)
  })

  it('task error if no principal planet is available for the new player', async () => {
    const state = await engineRepository.getState()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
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

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername)

    jest.spyOn(planetRepository, 'findAvailablePrincipalPlanetIds').mockResolvedValue([])

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    // we process the invalid task here
    await processTasks([task!], state)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      ERROR_TASK_STATUS
    )

    const createdPlayer = await playerRepository.findPlayerByUsername(newPlayerUsername)

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(state.lastProcessedTime)
    expect(processedTask!.errorDetails).toBe('no principal planet available')

    expect(createdPlayer).toBeNull()
  })

  it('task error if invalid race', async () => {
    const state = await engineRepository.getState()

    const newPlayerUsername = 'test_username'
    const newPlayerEmail = 'test_username@example.com'

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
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

    const task = await taskRepository.findNewPlayerTaskByUsername(newPlayerUsername)
    const player = await playerRepository.findPlayerByUsername(newPlayerUsername)
    const principalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(task!.status).toBe(PENDING_TASK_STATUS)
    expect(task!.isCancellable).toBe(false)
    expect(task!.processedAt).toBeNull()

    expect(player).toBeNull()

    expect(principalPlanet!.ownerId).toBeNull()

    // we process the invalid task here
    await processTasks([task!], state)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      newPlayerUsername,
      ERROR_TASK_STATUS
    )
    const createdPlayer = await playerRepository.findPlayerByUsername(newPlayerUsername)
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(state.lastProcessedTime)

    expect(processedTask!.errorDetails).toBe('invalid race')

    expect(createdPlayer).toBeNull()

    expect(newPrincipalPlanet!.ownerId).toBeNull()
  })

  it('creates one player when two orders of the same user were accepted', async () => {
    const race = await raceRepository.findRaceByName(pirates.name)
    const username = 'impatient_username'
    const newTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
      data: { username, email: 'impatient@example.com', raceId: race!._id.toString() },
      status: PENDING_TASK_STATUS,
      isCancellable: false,
      executeTaskAt: null,
      processedAt: null,
      processingDuration: null,
      history: [],
      errorDetails: null
    }
    const tasks = await getTaskModel<NewPlayerTaskType>().create([newTask, newTask])
    await processTasks(tasks, await engineRepository.getState())

    expect(await PlayerModel.countDocuments({ 'user.username': username })).toBe(1)
    const stored = await getTaskModel().find({ 'data.username': username }).sort({ _id: 1 })
    expect(stored.map(({ status }) => status)).toEqual([PROCESSED_TASK_STATUS, ERROR_TASK_STATUS])
  })

  it('task error if player already exists', async () => {
    const state = await engineRepository.getState()

    const newPlayerEmail = 'test_username@example.com'
    const newPlayerRace = await raceRepository.findRaceByName(pirates.name)

    const newPlayerTask: ITask<NewPlayerTaskType> = {
      type: NEW_PLAYER_TASK_TYPE,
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

    const task = await taskRepository.findNewPlayerTaskByUsername('invalid_test_username')
    const player = await playerRepository.findPlayerByUsername('invalid_test_username')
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
    await processTasks([task!], state)

    const processedTask = await taskRepository.findNewPlayerTaskByUsername(
      'invalid_test_username',
      ERROR_TASK_STATUS
    )
    const newPrincipalPlanet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )

    expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
    expect(processedTask!.isCancellable).toBe(false)
    expect(processedTask!.processedAt).toBe(state.lastProcessedTime)
    expect(processedTask!.errorDetails).toBe('player already created')

    expect(newPrincipalPlanet!.ownerId).toBeNull()
  })
})
