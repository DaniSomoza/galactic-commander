import { Route } from '../configuration/Server'
import userController from '../controllers/userController'
import { ACTIVATE_USER_PATH, LOGIN_USER_PATH, USER_PATH } from './constants'
import {
  ACTIVATE_USER_RATE_LIMIT,
  LOGIN_RATE_LIMIT,
  REGISTER_RATE_LIMIT
} from '../configuration/rateLimit'

const createUserRoute: Route = {
  url: USER_PATH,
  method: 'POST',
  handler: userController.createUser,
  config: { rateLimit: REGISTER_RATE_LIMIT }
}

const activateUserRoute: Route = {
  url: ACTIVATE_USER_PATH,
  method: 'POST',
  handler: userController.activateUser,
  config: { rateLimit: ACTIVATE_USER_RATE_LIMIT }
}

const loginRoute: Route = {
  url: LOGIN_USER_PATH,
  method: 'POST',
  handler: userController.login,
  config: { rateLimit: LOGIN_RATE_LIMIT }
}

const getUserRoute: Route = {
  url: USER_PATH,
  method: 'GET',
  handler: userController.getUser
}

const userRoutes = [createUserRoute, activateUserRoute, loginRoute, getUserRoute]

export default userRoutes
