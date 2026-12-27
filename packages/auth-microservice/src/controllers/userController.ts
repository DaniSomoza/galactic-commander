import { FastifyReply, FastifyRequest } from 'fastify'
import StatusCodes from 'http-status-codes'
import Joi from 'joi'

import { CreateUserData, LANGUAGES, activateUserData, loginData } from '../types/User'
import validateInputData from '../utils/validateInputData'
import userService from '../services/userService'
import handleErrorResponse from '../errors/handleErrorResponse'
import { getJWTFromAuthHeader } from '../lib/jwt'

// TODO: create validation utils to use them in the frontend validations
// password policy for new passwords
const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_LENGTH = 64

const userValidationSchema = Joi.object<CreateUserData>({
  email: Joi.string().email().required(),
  username: Joi.string().alphanum().min(5).max(30).required(),
  language: Joi.string()
    .valid(...LANGUAGES)
    .required(),
  // max length to limit the cost of the password hashing (Argon2id)
  password: Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH).required()
})

async function createUser(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, userValidationSchema)

    const { email, username, password, language } = request.body as CreateUserData

    const userCreated = await userService.createUser({
      email,
      username,
      password,
      language
    })

    response.code(StatusCodes.CREATED).send(userCreated)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const activationCodeSchema = Joi.object<activateUserData>({
  activationCode: Joi.string().required()
})

async function activateUser(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, activationCodeSchema)

    const { activationCode } = request.body as activateUserData

    const userActivated = await userService.activateUser(activationCode)

    response.code(StatusCodes.OK).send(userActivated)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const loginSchema = Joi.object<loginData>({
  email: Joi.string().email().required(),
  // no min length in the login: the password policy only applies to new passwords
  password: Joi.string().max(PASSWORD_MAX_LENGTH).required()
})

async function login(request: FastifyRequest, response: FastifyReply) {
  try {
    await validateInputData(request.body, loginSchema)

    const { email, password } = request.body as loginData

    const { user, sessionToken } = await userService.login(email, password)

    response.code(StatusCodes.OK).send({ user, sessionToken })
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

async function getUser(request: FastifyRequest, response: FastifyReply) {
  try {
    const jwtToken = getJWTFromAuthHeader(request.headers.authorization)

    const user = await userService.getUser(jwtToken)

    response.code(StatusCodes.OK).send(user)
  } catch (error) {
    const { code, body } = handleErrorResponse(error)

    return response.code(code).send(body)
  }
}

const userController = {
  createUser,
  activateUser,
  login,
  getUser
}

export default userController
