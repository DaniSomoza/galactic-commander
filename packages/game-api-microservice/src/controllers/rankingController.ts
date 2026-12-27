import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import validateInputData from 'auth-microservice/dist/utils/validateInputData'
import handleErrorResponse from 'auth-microservice/dist/errors/handleErrorResponse'
import { checkSessionToken, getJWTFromAuthHeader } from 'auth-microservice/dist/lib/jwt'

import rankingService from '../services/rankingService'
import { RankingQuery } from '../types/Ranking'

// The values of a query are texts, so they are converted instead of being strict.
const rankingValidationSchema = Joi.object<RankingQuery>({
  page: Joi.number().integer().min(1).default(1)
}).required()

async function getRanking(request: FastifyRequest, response: FastifyReply) {
  try {
    const { username } = checkSessionToken(getJWTFromAuthHeader(request.headers.authorization))
    const { page } = await validateInputData(request.query as RankingQuery, rankingValidationSchema)
    const result = await rankingService.getRanking({ username, page })
    return response.code(StatusCodes.OK).send(result)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)
    return response.code(code).send(body)
  }
}

export default getRanking
