import { FastifyReply, FastifyRequest, RouteOptions } from 'fastify'
import StatusCodes from 'http-status-codes'
import mongoose from 'mongoose'

import { HEALTH_PATH } from './constants'

// The container healthcheck uses it: the service answers and its database accepts commands.
// The public proxy does not expose it.
async function getHealth(_request: FastifyRequest, response: FastifyReply) {
  try {
    await mongoose.connection.db!.command({ ping: 1 })

    return response.code(StatusCodes.OK).send({ status: 'ok' })
  } catch {
    return response.code(StatusCodes.SERVICE_UNAVAILABLE).send({ status: 'unavailable' })
  }
}

const healthRoute: RouteOptions = {
  url: HEALTH_PATH,
  method: 'GET',
  handler: getHealth,
  // it is requested all the time: do not fill the logs
  logLevel: 'warn'
}

export default healthRoute
