import { createGzip } from 'node:zlib'
import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import messageService from '../services/messageService'
import { DeleteMessagesData, MarkMessagesAsReadData, MessagesQuery } from '../types/Message'

const emptyValidationSchema = Joi.object({})

async function getUnreadMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    await validateInputData(request.query, emptyValidationSchema)
    const unreadMessages = await messageService.getUnreadMessages(username)
    return response.code(StatusCodes.OK).send(unreadMessages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

// The values of a query are texts, so they are converted instead of being strict.
const getMessagesValidationSchema = Joi.object<MessagesQuery>({
  page: Joi.number().integer().min(1).default(1)
}).required()

async function getMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const { page } = await validateInputData(
      request.query as MessagesQuery,
      getMessagesValidationSchema
    )
    const messages = await messageService.getMessages(username, page)
    return response.code(StatusCodes.OK).send(messages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

const idParams = Joi.object<{ id: string }>({ id: Joi.string().hex().length(24).required() })

async function getMessage(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    await validateInputData(request.query, emptyValidationSchema)
    const { id } = await validateInputData(request.params as { id: string }, idParams)
    const message = await messageService.getMessage(username, id)
    return response.code(StatusCodes.OK).send(message)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

const messageIds = Joi.array().items(Joi.string().hex().length(24)).min(1)

const markMessagesAsReadValidationSchema = Joi.object<MarkMessagesAsReadData>({
  messageIds,
  all: Joi.boolean().valid(true)
})
  .xor('messageIds', 'all')
  .required()

const deleteMessagesValidationSchema = Joi.object<DeleteMessagesData>({
  messageIds: messageIds.required()
}).required()

async function markMessagesAsRead(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, markMessagesAsReadValidationSchema)

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const unreadMessages = await messageService.markMessagesAsRead(
      username,
      request.body as MarkMessagesAsReadData
    )

    response.code(StatusCodes.OK).send(unreadMessages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

async function deleteMessages(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, deleteMessagesValidationSchema)

    const { messageIds } = request.body as DeleteMessagesData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const unreadMessages = await messageService.deleteMessages(username, messageIds)

    response.code(StatusCodes.OK).send(unreadMessages)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

async function getBattleReport(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    await emptyValidationSchema.validateAsync(request.query)
    const { id } = await idParams.validateAsync(request.params)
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
  getMessage,
  getMessages,
  getUnreadMessages,
  markMessagesAsRead,
  deleteMessages
}

export default messageController
