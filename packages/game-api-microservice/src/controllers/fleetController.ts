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

import fleetService from '../services/fleetService'
import incomingFleetsService from '../services/incomingFleetsService'
import {
  ExplorePlanetData,
  DeployFleetData,
  FleetTypes,
  RecallFleetData,
  StopExplorationData
} from '../types/Fleets'

const fleetFields = {
  toPlanetCoordinates: Joi.object({
    galaxy: Joi.number().integer().min(1).max(GALAXIES).required(),
    sector: Joi.number().integer().min(1).max(SECTORS_PER_GALAXIES).required(),
    system: Joi.number().integer().min(1).max(SYSTEM_PER_SECTORS).required(),
    planet: Joi.number().integer().min(1).max(PLANETS_PER_SYSTEM).required()
  }).required(),
  fromPlanetCoordinates: Joi.object({
    galaxy: Joi.number().integer().min(1).max(GALAXIES).required(),
    sector: Joi.number().integer().min(1).max(SECTORS_PER_GALAXIES).required(),
    system: Joi.number().integer().min(1).max(SYSTEM_PER_SECTORS).required(),
    planet: Joi.number().integer().min(1).max(PLANETS_PER_SYSTEM).required()
  }).required(),
  fleetUnits: Joi.array()
    .items(
      Joi.object({
        unitName: Joi.string().required(),
        amount: Joi.number().integer().min(1).required()
      })
    )
    .min(1)
    .unique('unitName')
    .required(),
  executeTaskAt: Joi.number().integer().optional()
}

const exploreSchema = Joi.object<ExplorePlanetData>({
  ...fleetFields,
  isAutomatic: Joi.boolean().optional()
})
const deploySchema = Joi.object<DeployFleetData>({
  ...fleetFields,
  resources: Joi.number().integer().min(0).required()
}).strict()

const transportSchema = deploySchema.keys({
  deposit: Joi.number().integer().min(0).max(Joi.ref('resources')).required()
})

function submitFleet(fleetType: FleetTypes) {
  const schema = fleetType === 'TRANSPORT_FLEET_TYPE' ? transportSchema : deploySchema
  return async (request: FastifyRequest, response: FastifyReply) => {
    try {
      const data =
        fleetType === 'EXPLORE_FLEET_TYPE'
          ? {
              ...(await validateInputData(request.body as ExplorePlanetData, exploreSchema)),
              resources: 0
            }
          : await validateInputData(request.body as DeployFleetData, schema)
      const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
      const result = await fleetService.submitFleet({
        ...data,
        username,
        fleetType
      })
      return response.code(StatusCodes.CREATED).send(result)
    } catch (error) {
      const { code, body } = handleErrorResponse(error)
      return response.code(code).send(body)
    }
  }
}

const flightSchema = Joi.object<RecallFleetData>({
  taskId: Joi.string().hex().length(24).required()
})
  .strict()
  .required()

async function recall(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const { taskId } = await validateInputData(request.body as RecallFleetData, flightSchema)
    const result = await fleetService.recallFleet({ username, taskId })
    return response.code(StatusCodes.CREATED).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

async function stopExploration(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const { taskId } = await validateInputData(request.body as StopExplorationData, flightSchema)
    const result = await fleetService.stopExploration({ username, taskId })
    return response.code(StatusCodes.CREATED).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

const incomingFleetsSchema = Joi.object({})

async function getIncomingFleets(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    await validateInputData(request.query, incomingFleetsSchema)
    const result = await incomingFleetsService.getIncomingFleets(username)
    return response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

export default {
  getIncomingFleets,
  recall,
  stopExploration,
  explorePlanet: submitFleet('EXPLORE_FLEET_TYPE'),
  transport: submitFleet('TRANSPORT_FLEET_TYPE'),
  attack: submitFleet('ATTACK_FLEET_TYPE'),
  colonize: submitFleet('COLONIZE_FLEET_TYPE'),
  conquest: submitFleet('CONQUEST_FLEET_TYPE'),
  deploy: submitFleet('DEPLOY_FLEET_TYPE')
}
