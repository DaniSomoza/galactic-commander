import mongoose from 'mongoose'

import 'game-engine/dist/models/ResearchModel'
import 'game-engine/dist/models/PlanetModel'
import 'game-engine/dist/models/PlayerModel'
import 'game-engine/dist/models/RaceModel'
import 'game-engine/dist/models/UnitModel'
import 'game-engine/dist/models/FleetModel'
import 'game-engine/dist/models/PlayerUnitsModel'
import getMongoUri from 'game-engine/dist/configuration/getMongoUri'

const { MONGO_GAME_DB } = process.env

// throws if the database is not available: the service must not start without it
const connectToDatabase = async () => {
  try {
    await mongoose.connect(getMongoUri(), { dbName: MONGO_GAME_DB })

    console.log('Successfully connected to the game MongoDB database.')
  } catch (error) {
    console.error('Failed to connect to the game MongoDB database: ', error)
    throw error
  }
}

export default connectToDatabase
