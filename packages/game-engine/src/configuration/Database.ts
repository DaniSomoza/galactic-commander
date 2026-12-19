import mongoose from 'mongoose'

import getMongoUri from './getMongoUri'

const { MONGO_GAME_DB } = process.env

// throws if the database is not available: the engine must not run without it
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

export const disconnectFromDatabase = async () => {
  try {
    await mongoose.disconnect()
    console.log('Successfully disconnected from the MongoDB database.')
  } catch (error) {
    console.error('Failed to disconnect from the MongoDB database: ', error)
  }
}
