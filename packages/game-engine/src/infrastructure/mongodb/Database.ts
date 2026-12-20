import { logger, failureContext } from '../logging/engineLogger'
import mongoose from 'mongoose'

const { MONGO_URI, MONGO_USERNAME, MONGO_PASSWORD, MONGO_PORT, MONGO_GAME_DB } = process.env

// throws if the database is not available: the service must not start without it
const connectToDatabase = async () => {
  // MONGO_URI (e.g. MongoDB Atlas) or the local docker-compose MongoDB
  const connectionString =
    MONGO_URI ||
    `mongodb://${MONGO_USERNAME}:${MONGO_PASSWORD}@mongo:${MONGO_PORT}/?authSource=admin`

  await mongoose.connect(connectionString, { dbName: MONGO_GAME_DB })

  logger.info({ event: 'database_connected' })
}

export default connectToDatabase

export const disconnectFromDatabase = async () => {
  try {
    await mongoose.disconnect()
    logger.info({ event: 'database_disconnected' })
  } catch (error) {
    logger.error({ event: 'disconnect_failed', ...failureContext(error) })
  }
}
