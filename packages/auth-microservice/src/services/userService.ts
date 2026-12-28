import { generateHash, validateHash } from '../lib/encrypt'
import { sendActivationEmail } from '../lib/email'
import { generateActivationCode } from '../lib/uuid'
import { ACTIVATE_USER_PATH } from '../routes/constants'
import userRepository from '../repositories/userRepository'
import cleanUserFields from '../utils/cleanUserFields'
import NotFoundError from '../errors/NotFoundError'
import ConflictError from '../errors/ConflictError'
import ForbiddenError from '../errors/Forbidden'
import UnauthorizedError from '../errors/Unauthorized'
import { createJWT, checkSessionToken } from '../lib/jwt'
import getFrontendOrigins from '../utils/getFrontendOrigins'
import isEmailAllowed from '../utils/isEmailAllowed'
import {
  CreateUserData,
  LoginResponseType,
  createUserResponseType,
  getUserResponseType,
  userActivationResponseType
} from '../types/User'

const frontendOrigins = getFrontendOrigins()

async function createUser(newUserData: CreateUserData): Promise<createUserResponseType> {
  const { username, email, password, language } = newUserData

  if (!isEmailAllowed(email)) {
    throw new ForbiddenError('email not allowed', {})
  }

  const activationCode = generateActivationCode()
  const activationLink = `${frontendOrigins[0]}${ACTIVATE_USER_PATH}?activationCode=${activationCode}`

  const hashedPassword = await generateHash(password)

  const userCreated = await userRepository.createUser({
    username,
    email,
    language,
    password: hashedPassword, // we only store hashed passwords in our database
    activationCode,
    isActivated: false,
    isBanned: false,
    isAdmin: false
  })

  sendActivationEmail(email, username, language, activationLink)

  return { user: cleanUserFields(userCreated) }
}

async function activateUser(activationCode: string): Promise<userActivationResponseType> {
  const user = await userRepository.findUserByActivationCode(activationCode)

  if (!user) {
    throw new NotFoundError('invalid activation code', {})
  }

  const isAlreadyActivated = user.isActivated

  if (isAlreadyActivated) {
    throw new ConflictError('user already activated', {})
  }

  const userActivated = await userRepository.updateUser(user._id.toString(), { isActivated: true })

  if (!userActivated) {
    throw new ConflictError('error, unable to activate the user', {})
  }

  return {
    user: cleanUserFields(userActivated)
  }
}

// used to compare the password when the email does not exist, so the response time does not
// reveal if an email is registered (user enumeration)
let dummyPasswordHash: Promise<string> | undefined

function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash = dummyPasswordHash || generateHash(generateActivationCode())
  return dummyPasswordHash
}

async function login(email: string, password: string): Promise<LoginResponseType> {
  const user = await userRepository.findUserByEmail(email)

  const passwordHash = user ? user.password : await getDummyPasswordHash()
  const isPasswordValid = await validateHash(password, passwordHash)

  // the same error for a wrong password and for an email that does not exist
  if (!user || !isPasswordValid) {
    throw new UnauthorizedError('invalid credentials', {})
  }

  const userData = cleanUserFields(user)
  const isUserActivated = user.isActivated

  // these checks are done only after a valid password
  if (!isUserActivated) {
    throw new ForbiddenError('user not activated', {})
  }

  const isUserBanned = user.isBanned

  if (isUserBanned) {
    throw new ForbiddenError('user banned', {})
  }

  const sessionToken = createJWT(userData)

  return {
    user: userData,
    sessionToken
  }
}

async function getUser(jwtToken: string): Promise<getUserResponseType> {
  const userData = checkSessionToken(jwtToken)

  const user = await userRepository.findUserByEmail(userData.email)

  if (!user) {
    throw new NotFoundError('user not found', {})
  }

  const isUserActivated = user.isActivated
  const isUserBanned = user.isBanned

  if (!isUserActivated) {
    throw new ForbiddenError('user not activated', {})
  }

  if (isUserBanned) {
    throw new ForbiddenError('user banned', {})
  }

  return { user: cleanUserFields(user) }
}

const userService = {
  createUser,
  activateUser,
  login,
  getUser
}

export default userService
