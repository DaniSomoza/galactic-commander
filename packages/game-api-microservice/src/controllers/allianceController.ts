import { FastifyRequest, FastifyReply } from 'fastify'
import Joi from 'joi'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { allianceCommand } from 'game-engine/dist/domain/tasks/taskValidation'
import type { AllianceCommand } from 'game-engine/dist/domain/types/IAlliance'
import { getAlliance, submitAlliance } from '../services/allianceService'

const universeName = Joi.string().required()
const query = Joi.object<{ universeName: string }>({ universeName })
const requestBody = Joi.object<{ universeName: string; command: AllianceCommand }>({
  universeName,
  command: allianceCommand
}).required()

export default async function allianceController(request: FastifyRequest, reply: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    if (request.method === 'GET') {
      const data = await query.validateAsync(request.query)
      return reply.send(await getAlliance(username, data.universeName))
    }
    const data = await requestBody.validateAsync(request.body, { convert: false })
    return reply.code(202).send(await submitAlliance(username, data.universeName, data.command))
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return reply.code(code).send(body)
  }
}
