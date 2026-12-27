import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import taskService from '../services/taskService'
import taskLogService from '../services/taskLogService'
import { taskLogCategories, taskLogStatuses, TaskLogQuery } from '../types/TaskLog'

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

// The values of a query are texts, so they are converted instead of being strict.
const date = Joi.number().integer().min(0)
const getTasksValidationSchema = Joi.object<TaskLogQuery>({
  status: Joi.string()
    .valid(...taskLogStatuses)
    .default('FINISHED'),
  category: Joi.string().valid(...taskLogCategories),
  from: date,
  to: date.when('from', { is: Joi.exist(), then: Joi.number().min(Joi.ref('from')) }),
  page: Joi.number().integer().min(1).max(100_000).default(1)
}).required()

async function getTasks(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const query = await validateInputData(request.query as TaskLogQuery, getTasksValidationSchema)
    const result = await taskLogService.getTasks({ username, ...query })
    return response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

const taskController = {
  getTask,
  getTasks
}

export default taskController
