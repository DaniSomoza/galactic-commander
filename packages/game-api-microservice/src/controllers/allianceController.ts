import { FastifyRequest, FastifyReply } from 'fastify'
import Joi from 'joi'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { allianceCommand } from 'game-engine/dist/domain/tasks/taskValidation'
import type { AllianceCommand } from 'game-engine/dist/domain/types/IAlliance'
import { getAlliance, submitAlliance } from '../services/allianceService'

const query = Joi.object({})
const requestBody = Joi.object<{ command: AllianceCommand }>({
  command: allianceCommand
}).required()

export default async function allianceController(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    if (request.method === 'GET') {
      await query.validateAsync(request.query)
      return reply.send(await getAlliance(username))
    }
    const data = await requestBody.validateAsync(request.body, { convert: false })
    return reply.code(202).send(await submitAlliance(username, data.command))
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return reply.code(code).send(body)
  }
}
