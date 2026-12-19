import mongoose from 'mongoose'

import getMongoUri from './getMongoUri'

const { MONGO_AUTH_DB } = process.env

// throws if the database is not available: the service must not start without it
const connectToDatabase = async () => {
  try {
    await mongoose.connect(getMongoUri(), { dbName: MONGO_AUTH_DB })

    console.log('Successfully connected to the auth MongoDB database.')
  } catch (error) {
    console.error('Failed to connect to the auth MongoDB database: ', error)
    throw error
  }
}

export default connectToDatabase
