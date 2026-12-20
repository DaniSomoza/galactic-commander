import mongoose from 'mongoose'

import 'game-engine/dist/infrastructure/mongodb/models/ResearchModel'
import 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import 'game-engine/dist/infrastructure/mongodb/models/RaceModel'
import 'game-engine/dist/infrastructure/mongodb/models/UnitModel'
import 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'

const { MONGO_URI, MONGO_USERNAME, MONGO_PASSWORD, MONGO_PORT, MONGO_GAME_DB } = process.env

// throws if the database is not available: the service must not start without it
const connectToDatabase = async () => {
  try {
    // MONGO_URI (e.g. MongoDB Atlas) or the local docker-compose MongoDB
    const connectionString =
      MONGO_URI ||
      `mongodb://${MONGO_USERNAME}:${MONGO_PASSWORD}@mongo:${MONGO_PORT}/?authSource=admin`

    await mongoose.connect(connectionString, { dbName: MONGO_GAME_DB })

    console.log('Successfully connected to the game MongoDB database.')
  } catch (error) {
    console.error('Failed to connect to the game MongoDB database: ', error)
    throw error
  }
}

export default connectToDatabase
