import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import { testServer } from './testSetup'

const getHealth = () => testServer.server.inject({ method: 'GET', url: '/health' })

describe('health', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('answers without a session when the database is available', async () => {
    const response = await getHealth()

    expect(response.statusCode).toEqual(StatusCodes.OK)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('reports an unavailable database without its details', async () => {
    jest
      .spyOn(mongoose.connection.db!, 'command')
      .mockRejectedValue(new Error('mongodb://user:secret@mongo'))

    const response = await getHealth()

    expect(response.statusCode).toEqual(StatusCodes.SERVICE_UNAVAILABLE)
    expect(response.json()).toEqual({ status: 'unavailable' })
  })
})
