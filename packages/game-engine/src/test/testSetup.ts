import os from 'os'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'

import { PLAYER_TEST_1_PIRATE } from './mocks/playerMocks'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import races from '../assets/races/races'
import RaceModel from '../infrastructure/mongodb/models/RaceModel'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import pirates from '../assets/races/pirates'
import ALL_PLANETS_MOCK, { PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import AllianceModel from '../infrastructure/mongodb/models/AllianceModel'
import { saveEngineStats } from '../infrastructure/metrics/engineStats'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import EngineHourModel from '../infrastructure/mongodb/models/EngineHourModel'
import EngineFailureModel from '../infrastructure/mongodb/models/EngineFailureModel'
import EngineOpenSecondModel from '../infrastructure/mongodb/models/EngineOpenSecondModel'
import ENGINE_MOCK from './mocks/engineMock'
import ResearchModel from '../infrastructure/mongodb/models/ResearchModel'
import researches from '../assets/researches/researches'
import { IPlayer } from '../domain/types/IPlayer'
import { TaskType } from '../domain/types/ITask'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import ALL_UNITS_MOCK from './mocks/unitMocks'
import PlayerUnitsModel from '../infrastructure/mongodb/models/PlayerUnitsModel'
import MessageModel from '../infrastructure/mongodb/models/MessageModel'

// initialize database: a single node replica set (the engine uses transactions)
let mongoTestDB: MongoMemoryReplSet

export async function connectToTestDatabase() {
  mongoTestDB = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' }
  })
  const mongoUri = mongoTestDB.getUri()
  await mongoose.connect(mongoUri, { runtimeAdapters: { os } })
  // Mongoose stops the queries when the last heartbeat is too old for Date.now(). The tests move the
  // clock, so it must not use the heartbeats.
  mongoose.connection.getClient().removeAllListeners('serverHeartbeatSucceeded')
  // create the collections and indexes before the tests (they can not be created in parallel
  // with a transaction)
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

  // update test player principal planet
  principalPlanet.ownerId = player1Pirate._id.toString()

  await principalPlanet.save()
}

export async function restoreTestDatabase() {
  await AllianceModel.deleteMany({})
  await EngineState.deleteMany({})
  // a failed cycle does not wait for its save
  await saveEngineStats()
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

// Starting a replica set, electing a primary and building indexes can exceed Jest's
// default hook timeout on a busy CI worker. Keep the normal timeout for individual tests.
beforeAll(connectToTestDatabase, 60_000)

beforeEach(mockTestGameDatabase)

afterEach(restoreTestDatabase)

afterAll(disconnectToTestDatabase)
