// session tokens of the tests (the services do not work without a JWT secret)
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret'

import { MongoMemoryServer } from 'mongodb-memory-server'
import os from 'os'
import mongoose from 'mongoose'

import { ALL_USERS_MOCK } from './mocks/userMocks'
import UserModel from '../models/UserModel'
import Server from '../configuration/Server'
import authRoutes from '../routes/authRoutes'

jest.mock('../lib/email', () => ({
  sendActivationEmail: jest.fn().mockResolvedValue(true)
}))

// initialize database
let mongoTestDB = new MongoMemoryServer()

export async function connectToTestDatabase() {
  mongoTestDB = await MongoMemoryServer.create()
  const mongoUri = await mongoTestDB.getUri()
  // the MongoDB driver loads the os module with a dynamic import(), not supported by the Jest
  // sandbox (CommonJS) without --experimental-vm-modules: we provide it explicitly
  await mongoose.connect(mongoUri, { runtimeAdapters: { os } })
  // the unique indexes are created in the background: wait for them
  await UserModel.init()
}

export async function disconnectToTestDatabase() {
  await mongoose.disconnect()
  await mongoTestDB.stop()
}

export async function mockTestDatabase() {
  await Promise.all([...ALL_USERS_MOCK.map((user) => UserModel.create(user))])
}

export async function restoreTestDatabase() {
  await UserModel.deleteMany({})
}

// initialize server
const serverOptions = {
  logger: false
}

export const testServer = new Server(serverOptions)
testServer.addRoutes(authRoutes)
// the tests use testServer.server.inject (no need to listen to a port, so the test files can run
// in parallel)
testServer.configureCors(['http://localhost:3000'])

beforeAll(async () => {
  await connectToTestDatabase()
})

beforeEach(mockTestDatabase)

afterEach(restoreTestDatabase)

afterAll(async () => {
  await disconnectToTestDatabase()
  await testServer.server.close()
})
