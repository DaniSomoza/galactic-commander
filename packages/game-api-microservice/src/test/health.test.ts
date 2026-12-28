import StatusCodes from 'http-status-codes'

import { testServer } from './helpers/testServer'

describe('health', () => {
  it('answers without a session when the database is available', async () => {
    const response = await testServer.server.inject({ method: 'GET', url: '/health' })

    expect(response.statusCode).toEqual(StatusCodes.OK)
    expect(response.json()).toEqual({ status: 'ok' })
  })
})
