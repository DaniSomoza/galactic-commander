import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import researchService from '../services/researchService'
import { CancelResearchData, StartResearchData, updateResearchQueueData } from '../types/Research'

const researchValidationSchema = Joi.object<StartResearchData>({
  researchName: Joi.string().required(),
  executeTaskAt: Joi.number().integer().optional()
})

async function startResearch(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, researchValidationSchema)

    const { researchName, executeTaskAt } = request.body as StartResearchData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const startResearchTask = await researchService.startResearch({
      username,
      researchName,
      executeTaskAt
    })

    response.code(StatusCodes.CREATED).send(startResearchTask)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const updateResearchQueueValidationSchema = Joi.object<updateResearchQueueData>({
  researchQueue: Joi.array().items(Joi.string()).required()
}).strict()

async function updateResearchQueue(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateResearchQueueValidationSchema)

    const { researchQueue } = request.body as updateResearchQueueData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const result = await researchService.updateResearchQueue({
      username,
      researchQueue
    })

    response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const cancelResearchValidationSchema = Joi.object<CancelResearchData>({
  taskId: Joi.string().hex().length(24).required()
})
  .strict()
  .required()

async function cancelResearch(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, cancelResearchValidationSchema)

    const { taskId } = request.body as CancelResearchData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const result = await researchService.cancelResearch({ username, taskId })

    response.code(StatusCodes.CREATED).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const researchController = {
  startResearch,
  updateResearchQueue,
  cancelResearch
}

export default researchController
