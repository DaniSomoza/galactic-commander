import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'

import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import serverStatusService from '../services/serverStatusService'

async function getServerStatus(request: FastifyRequest, response: FastifyReply) {
  try {
    checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))

    const status = await serverStatusService.getServerStatus()

    return response.code(StatusCodes.OK).send({ status })
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

export default getServerStatus
