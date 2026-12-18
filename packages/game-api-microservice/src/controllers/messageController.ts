import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import messageService from '../services/messageService'
import { updateMessagesData } from '../types/Message'

const getMessagesValidationSchema = Joi.object<{ universeName: string }>({
  universeName: Joi.string().required()
})

async function getMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.query, getMessagesValidationSchema)

    const { universeName } = request.query as { universeName: string }

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.getMessages(username, universeName)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const updateMessagesValidationSchema = Joi.object<updateMessagesData>({
  universeName: Joi.string().required(),
  messageIds: Joi.array().items(Joi.string().hex().length(24)).min(1).required()
})

async function markMessagesAsRead(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateMessagesValidationSchema)

    const { universeName, messageIds } = request.body as updateMessagesData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.markMessagesAsRead(username, universeName, messageIds)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

async function deleteMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateMessagesValidationSchema)

    const { universeName, messageIds } = request.body as updateMessagesData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const messages = await messageService.deleteMessages(username, universeName, messageIds)

    response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const messageController = {
  getMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageController
