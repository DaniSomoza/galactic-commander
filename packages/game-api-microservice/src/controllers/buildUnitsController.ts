import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'
import {
  GALAXIES,
  PLANETS_PER_SYSTEM,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/dist/domain/types/IPlanet'

import buildUnitsService from '../services/buildUnitsService'
import { CancelBuildUnitsData, StartBuildUnitsData, updateBuildUnitsQueueData } from '../types/Unit'

const buildUnitsValidationSchema = Joi.object<StartBuildUnitsData>({
  unitName: Joi.string().required(),
  amount: Joi.number().integer().min(1).required(),
  planetCoordinates: Joi.object({
    galaxy: Joi.number().integer().min(1).max(GALAXIES).required(),
    sector: Joi.number().integer().min(1).max(SECTORS_PER_GALAXIES).required(),
    system: Joi.number().integer().min(1).max(SYSTEM_PER_SECTORS).required(),
    planet: Joi.number().integer().min(1).max(PLANETS_PER_SYSTEM).required()
  }).required(),
  executeTaskAt: Joi.number().integer().optional()
})

async function startBuildUnits(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, buildUnitsValidationSchema)

    const { unitName, amount, planetCoordinates, executeTaskAt } =
      request.body as StartBuildUnitsData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const startBuildUnitsTask = await buildUnitsService.startBuildUnits({
      username,
      unitName,
      amount,
      planetCoordinates,
      executeTaskAt
    })

    response.code(StatusCodes.CREATED).send(startBuildUnitsTask)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const updateBuildUnitsQueueValidationSchema = Joi.object<updateBuildUnitsQueueData>({
  buildUnitsQueue: Joi.array()
    .items(
      Joi.object({
        unitName: Joi.string().required(),
        amount: Joi.number().integer().min(1).required()
      })
    )
    .required(),
  planetCoordinates: Joi.object({
    galaxy: Joi.number().integer().min(1).max(GALAXIES).required(),
    sector: Joi.number().integer().min(1).max(SECTORS_PER_GALAXIES).required(),
    system: Joi.number().integer().min(1).max(SYSTEM_PER_SECTORS).required(),
    planet: Joi.number().integer().min(1).max(PLANETS_PER_SYSTEM).required()
  }).required(),
  unitType: Joi.string().valid('TROOP', 'SPACESHIP', 'DEFENSE').required()
}).strict()

async function updateBuildUnitsQueue(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, updateBuildUnitsQueueValidationSchema)

    const { buildUnitsQueue, unitType, planetCoordinates } =
      request.body as updateBuildUnitsQueueData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const result = await buildUnitsService.updateBuildUnitsQueue({
      username,
      buildUnitsQueue,
      planetCoordinates,
      unitType
    })

    response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const cancelBuildUnitsValidationSchema = Joi.object<CancelBuildUnitsData>({
  taskId: Joi.string().hex().length(24).required()
})
  .strict()
  .required()

async function cancelBuildUnits(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, cancelBuildUnitsValidationSchema)

    const { taskId } = request.body as CancelBuildUnitsData

    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const { username } = checkSessionToken(jwtToken)

    const result = await buildUnitsService.cancelBuildUnits({ username, taskId })

    response.code(StatusCodes.CREATED).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const buildUnitsController = {
  startBuildUnits,
  updateBuildUnitsQueue,
  cancelBuildUnits
}

export default buildUnitsController
