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

import planetService from '../services/planetService'
import { AbandonPlanetData, ExploredPlanetsQuery, planetTabs } from '../types/Planet'

const abandonPlanetValidationSchema = Joi.object<AbandonPlanetData>({
  planetCoordinates: Joi.object({
    galaxy: Joi.number().integer().min(1).max(GALAXIES).required(),
    sector: Joi.number().integer().min(1).max(SECTORS_PER_GALAXIES).required(),
    system: Joi.number().integer().min(1).max(SYSTEM_PER_SECTORS).required(),
    planet: Joi.number().integer().min(1).max(PLANETS_PER_SYSTEM).required()
  }).required()
})
  .strict()
  .required()

async function abandonPlanet(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const { planetCoordinates } = await validateInputData(
      request.body as AbandonPlanetData,
      abandonPlanetValidationSchema
    )
    const result = await planetService.abandonPlanet({ username, planetCoordinates })
    return response.code(StatusCodes.CREATED).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

// The values of a query are texts, so they are converted instead of being strict.
const exploredPlanetsValidationSchema = Joi.object<ExploredPlanetsQuery>({
  tab: Joi.string()
    .valid(...planetTabs)
    .required(),
  page: Joi.number().integer().min(1).default(1)
}).required()

async function getExploredPlanets(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const query = await validateInputData(
      request.query as ExploredPlanetsQuery,
      exploredPlanetsValidationSchema
    )
    const result = await planetService.getExploredPlanets({ username, ...query })
    return response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

export default { abandonPlanet, getExploredPlanets }
