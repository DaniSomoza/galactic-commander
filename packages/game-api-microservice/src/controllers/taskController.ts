import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import taskService from '../services/taskService'

const getTaskValidationSchema = Joi.object<{ taskId: string }>({
  taskId: Joi.string().hex().length(24).required()
})

async function getTask(request: FastifyRequest, response: FastifyReply) {
  try {
    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    await validateInputData(request.query, getTaskValidationSchema)

    const { taskId } = request.query as { taskId: string }

    const task = await taskService.getTask(username, taskId)

    response.code(StatusCodes.OK).send(task)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const taskController = {
  getTask
}

export default taskController
