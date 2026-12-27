// session tokens of the tests (the services do not work without a JWT secret)
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret'

import { MongoMemoryReplSet } from 'mongodb-memory-server'
import os from 'os'
import mongoose from 'mongoose'

import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import AllianceModel from 'game-engine/dist/infrastructure/mongodb/models/AllianceModel'
import EngineState from 'game-engine/dist/infrastructure/mongodb/models/EngineState'
import EngineHourModel from 'game-engine/dist/infrastructure/mongodb/models/EngineHourModel'
import EngineFailureModel from 'game-engine/dist/infrastructure/mongodb/models/EngineFailureModel'
import EngineOpenSecondModel from 'game-engine/dist/infrastructure/mongodb/models/EngineOpenSecondModel'
import ENGINE_MOCK from 'game-engine/dist/test/mocks/engineMock'
import researches from 'game-engine/dist/assets/researches/researches'
import races from 'game-engine/dist/assets/races/races'
import pirates from 'game-engine/dist/assets/races/pirates'
import RaceModel from 'game-engine/dist/infrastructure/mongodb/models/RaceModel'
import raceRepository from 'game-engine/dist/infrastructure/mongodb/repositories/raceRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import { IPlayer } from 'game-engine/dist/domain/types/IPlayer'
import ResearchModel from 'game-engine/dist/infrastructure/mongodb/models/ResearchModel'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import ALL_PLANETS_MOCK, { PRINCIPAL_PLANET_TEST_1 } from 'game-engine/dist/test/mocks/planetMocks'
import ALL_UNITS_MOCK from 'game-engine/dist/test/mocks/unitMocks'
import { TaskType } from 'game-engine/dist/domain/types/ITask'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import UnitModel from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'
import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import PlayerUnitsModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'
import MessageModel from 'game-engine/dist/infrastructure/mongodb/models/MessageModel'

// initialize database
let mongoTestDB: MongoMemoryReplSet

export async function connectToTestDatabase() {
  mongoTestDB = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  const mongoUri = mongoTestDB.getUri()
  // the MongoDB driver loads the os module with a dynamic import(), not supported by the Jest
  // sandbox (CommonJS) without --experimental-vm-modules: we provide it explicitly
  await mongoose.connect(mongoUri, { runtimeAdapters: { os } })
  // Mongoose stops the queries when the last heartbeat is too old for Date.now(). The tests move the
  // clock, so it must not use the heartbeats.
  mongoose.connection.getClient().removeAllListeners('serverHeartbeatSucceeded')
  await mongoose.connection.syncIndexes()
}

export async function disconnectToTestDatabase() {
  await mongoose.disconnect()
  await mongoTestDB.stop()
}

export async function mockTestGameDatabase() {
  // add test engine state
  await EngineState.create(ENGINE_MOCK)

  // add test planets
  await Promise.all(
    ALL_PLANETS_MOCK.map(async (planet) => (await PlanetModel.create({ ...planet })).save())
  )

  // add all researches (we can use production values)
  const testResearches = await Promise.all(
    researches.map(async (research) => (await ResearchModel.create(research)).save())
  )

  // add unit with requisites
  const unitsWithRequisites = ALL_UNITS_MOCK.map((unit) => ({
    ...unit,
    requirements: {
      researches: unit.requirements.researches.map(({ level, research: playerResearch }) => ({
        level,
        research: testResearches.find((research) => research.name === playerResearch.name)!._id
      }))
    }
  }))

  const testUnits = await Promise.all(
    unitsWithRequisites.map((research) => UnitModel.create(research))
  )

  // add all races (we can use production values)
  await Promise.all(
    races.map((race) =>
      RaceModel.create({
        ...race,
        researches: testResearches
          .filter((research) => research.raceName === race.name)
          .map((research) => research._id),
        units: testUnits
          .filter((unit) => unit.raceName === race.name)
          .map((research) => research._id)
      })
    )
  )

  const principalPlanet = (await planetRepository.findPlanetByCoordinates(
    PRINCIPAL_PLANET_TEST_1.coordinates
  ))!

  const testPlayerRace = (await raceRepository.findRaceByName(pirates.name))!

  // player test 1 pirate
  const player1: IPlayer = {
    ...PLAYER_TEST_1_PIRATE,
    race: testPlayerRace,
    planets: {
      principal: principalPlanet,
      colonies: [principalPlanet]
    }
  }

  const player1Pirate = await PlayerModel.create(player1)

  // update player principal planet
  principalPlanet.ownerId = player1Pirate._id.toString()
  principalPlanet.exploredBy = [player1Pirate._id.toString()]
  await principalPlanet.save()
  await player1Pirate.save()
}

export async function restoreTestDatabase() {
  await AllianceModel.deleteMany({})
  await EngineState.deleteMany({})
  await EngineHourModel.deleteMany({})
  await EngineFailureModel.deleteMany({})
  await EngineOpenSecondModel.deleteMany({})
  await RaceModel.deleteMany({})
  await ResearchModel.deleteMany({})
  await PlanetModel.deleteMany({})
  await PlayerModel.deleteMany({})
  await UnitModel.deleteMany({})
  await FleetModel.deleteMany({})
  await PlayerUnitsModel.deleteMany({})
  await MessageModel.deleteMany({})
  const taskModel = getTaskModel<TaskType>()
  await taskModel.deleteMany({})
}

beforeAll(connectToTestDatabase)

beforeEach(mockTestGameDatabase)

afterEach(restoreTestDatabase)

afterAll(disconnectToTestDatabase)
