import { createGzip } from 'node:zlib'
import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import messageService from '../services/messageService'
import { updateMessagesData } from '../types/Message'

const getMessagesValidationSchema = Joi.object({})

async function getMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.query, getMessagesValidationSchema)

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.getMessages(username)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const updateMessagesValidationSchema = Joi.object<updateMessagesData>({
  messageIds: Joi.array().items(Joi.string().hex().length(24)).min(1).required()
})

async function markMessagesAsRead(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateMessagesValidationSchema)

    const { messageIds } = request.body as updateMessagesData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.markMessagesAsRead(username, messageIds)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

async function deleteMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateMessagesValidationSchema)

    const { messageIds } = request.body as updateMessagesData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.deleteMessages(username, messageIds)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const reportParams = Joi.object<{ id: string }>({ id: Joi.string().hex().length(24).required() })

async function getBattleReport(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    await getMessagesValidationSchema.validateAsync(request.query)
    const { id } = await reportParams.validateAsync(request.params)
    const report = await messageService.getBattleReport(username, id)
    response
      .type('application/json')
      .header('Cache-Control', 'private, no-store')
      .header('Vary', 'Accept-Encoding')
    if (request.headers['accept-encoding']?.split(',').some((value) => value.trim() === 'gzip')) {
      return response
        .header('Content-Encoding', 'gzip')
        .send(report.compose(createGzip({ level: 1 })))
    }
    return response.send(report)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

const messageController = {
  getBattleReport,
  getMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageController
