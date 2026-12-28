import StatusCodes from 'http-status-codes'

import UserModel from '../models/UserModel'
import * as emailLib from '../lib/email'
import * as jwtLib from '../lib/jwt'
import { testServer } from './testSetup'
import { ACTIVE_USER, BANNED_USER, UNCONFIRMED_USER } from './mocks/userMocks'
import { validateHash } from '../lib/encrypt'
import { createJWT } from '../lib/jwt'
import { UserType } from '../types/User'

describe('users', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('user creation', () => {
    it('creates a new valid user', async () => {
      const newUserData = {
        email: 'new-user@example.com',
        password: 'valid-password',
        username: 'newUser',
        language: 'english'
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: newUserData
      })

      expect(response.statusCode).toEqual(StatusCodes.CREATED)

      // a new email is sent
      expect(emailLib.sendActivationEmail).toHaveBeenCalledWith(
        newUserData.email,
        newUserData.username,
        'english',
        expect.stringMatching(/\/user\/activate\?activationCode=.+/)
      )

      const newUser = await UserModel.findOne({
        username: newUserData.username
      })

      // new user is present in the database
      expect(newUser?.email).toEqual(newUserData.email)
      expect(newUser?.username).toEqual(newUserData.username)
      expect(newUser?.language).toBe('english')
      expect(response.json().user.language).toBe('english')

      // correct hashed password is stored in the database
      expect(await validateHash(newUserData.password, newUser?.password as string)).toBe(true)
    })

    it.each([undefined, 'french', '', ['spanish']])('rejects the language %p', async (language) => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: {
          email: 'language@example.com',
          password: 'valid-password',
          username: 'languageUser',
          language
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()
      expect(await UserModel.findOne({ username: 'languageUser' })).toBe(null)
    })

    describe('closed registration', () => {
      afterEach(() => {
        delete process.env.ALLOWED_EMAILS
      })

      it.each([
        ['friend@example.com', StatusCodes.CREATED],
        ['stranger@example.com', StatusCodes.FORBIDDEN],
        ['Friend@example.com', StatusCodes.FORBIDDEN],
        ['example.com@example.com', StatusCodes.FORBIDDEN]
      ])('answers to %s with %i', async (email, statusCode) => {
        process.env.ALLOWED_EMAILS = 'other@example.com, friend@example.com'

        const response = await testServer.server.inject({
          method: 'POST',
          url: '/user',
          body: { email, password: 'valid-password', username: 'invited', language: 'english' }
        })

        const isAllowed = statusCode === StatusCodes.CREATED
        expect(response.statusCode).toBe(statusCode)
        expect(await UserModel.countDocuments({ email })).toBe(isAllowed ? 1 : 0)
        expect(emailLib.sendActivationEmail).toHaveBeenCalledTimes(isAllowed ? 1 : 0)
      })
    })

    it('returns a validation error if the password is too short', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: {
          email: 'short-password@example.com',
          password: 'short12', // 7 characters
          username: 'shortPassword',
          language: 'english'
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
      expect(await UserModel.findOne({ username: 'shortPassword' })).toBe(null)
    })

    it('returns a validation error if the password is too long', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: {
          email: 'long-password@example.com',
          password: 'a'.repeat(65),
          username: 'longPassword',
          language: 'english'
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    })

    it('returns a validation error if the email is not present', async () => {
      const invalidUserData = {
        // email is not present
        password: 'valid-password',
        username: 'newUser',
        language: 'english'
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: invalidUserData
      })

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    })

    it('returns a validation error if the password is not present', async () => {
      const invalidUserData = {
        email: 'new-user@example.com',
        // password is not present
        username: 'newUser',
        language: 'english'
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: invalidUserData
      })

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    })

    it('returns a validation error if the username is not present', async () => {
      const invalidUserData = {
        email: 'new-user@example.com',
        password: 'valid-password'
        // username is not present
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: invalidUserData
      })

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    })

    it('returns an error if the username already exists', async () => {
      const duplicatedUserData = {
        email: 'duplicated-user@example.com',
        password: 'valid-password',
        username: ACTIVE_USER.username, // duplicated username
        language: 'english'
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: duplicatedUserData
      })

      // no email is sent
      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()
      expect(response.statusCode).toEqual(StatusCodes.CONFLICT)

      // duplicated user is not present in the database
      const newDuplicatedUser = await UserModel.findOne({
        email: duplicatedUserData.email
      })

      expect(newDuplicatedUser).toBeNull()
    })

    it('returns an error if the email already exists', async () => {
      const duplicatedUserData = {
        email: ACTIVE_USER.email, // duplicated email
        password: 'valid-password',
        username: 'duplicated',
        language: 'english'
      }

      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user',
        body: duplicatedUserData
      })

      // no email is sent
      expect(emailLib.sendActivationEmail).not.toHaveBeenCalled()
      expect(response.statusCode).toEqual(StatusCodes.CONFLICT)

      // duplicated user is not present in the database
      const newDuplicatedUser = await UserModel.findOne({
        username: duplicatedUserData.username
      })

      expect(newDuplicatedUser).toBeNull()
    })
  })

  describe('user activation', () => {
    it('activates a new user', async () => {
      const unconfirmedUser = await UserModel.findOne({
        username: UNCONFIRMED_USER.username
      })

      expect(unconfirmedUser?.isActivated).toBe(false)

      // activate user
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/activate',
        body: {
          activationCode: UNCONFIRMED_USER.activationCode
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.OK)

      const activatedUser = await UserModel.findOne({
        username: UNCONFIRMED_USER.username
      })

      expect(activatedUser?.isActivated).toBe(true)
    })

    it('returns a conflict error if the user is already validated', async () => {
      const user = await UserModel.findOne({
        username: ACTIVE_USER.username
      })

      // already activated
      expect(user?.isActivated).toBe(true)

      // activate user
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/activate',
        body: {
          activationCode: ACTIVE_USER.activationCode
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.CONFLICT)
      // the user data is not included in the error
      expect(JSON.parse(response.body).details).toEqual({})
      expect(response.body).not.toContain(ACTIVE_USER.email)
    })

    it('returns a validation error without an activationCode', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/activate',
        body: {}
      })

      expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
    })

    it('returns a not found error if the activationCode is invalid', async () => {
      // activate user
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/activate',
        body: {
          activationCode: 'invalid-activation-code'
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)
    })
  })

  describe('user login', () => {
    it('creates a user session with valid credentials', async () => {
      const testSessionTokenMock = 'mocked-jwt-token'
      const createJWTMock = jest.spyOn(jwtLib, 'createJWT')
      createJWTMock.mockReturnValue(testSessionTokenMock)

      expect(createJWTMock).not.toHaveBeenCalled()

      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: ACTIVE_USER.email,
          password: 'secret' // valid user password
        }
      })

      const { sessionToken } = JSON.parse(response.body)

      expect(response.statusCode).toEqual(StatusCodes.OK)
      expect(sessionToken).toBeDefined()
      expect(createJWTMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: ACTIVE_USER.email
        })
      )
      expect(sessionToken).toEqual(testSessionTokenMock)

      createJWTMock.mockRestore()
    })

    it('returns unauthorized error with invalid credentials', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: ACTIVE_USER.email,
          password: 'invalid secret' // invalid user password
        }
      })

      const { sessionToken } = JSON.parse(response.body)

      expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
      expect(sessionToken).not.toBeDefined()
    })

    it('returns the same unauthorized error if the email does not exist (no user enumeration)', async () => {
      const notExistingEmailResponse = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: 'no-existing-user@example.com', // non existing user
          password: 'secret'
        }
      })

      const invalidPasswordResponse = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: ACTIVE_USER.email,
          password: 'invalid secret'
        }
      })

      expect(notExistingEmailResponse.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
      expect(invalidPasswordResponse.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
      expect(notExistingEmailResponse.body).toEqual(invalidPasswordResponse.body)
      expect(JSON.parse(notExistingEmailResponse.body)).toEqual({
        error: 'invalid credentials',
        details: {}
      })
    })

    it('does not check the activation before validating the password', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: UNCONFIRMED_USER.email,
          password: 'invalid secret'
        }
      })

      // an invalid password does not reveal that the user is not activated
      expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
      expect(JSON.parse(response.body).error).toEqual('invalid credentials')
    })

    it('allows to log in with passwords created before the current password policy', async () => {
      // the mocked users have a 6 characters password ('secret')
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: ACTIVE_USER.email,
          password: 'secret'
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.OK)
    })

    it('returns forbidden error if user is not activated', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: UNCONFIRMED_USER.email,
          password: 'secret' // valid user password
        }
      })

      const { sessionToken } = JSON.parse(response.body)

      expect(response.statusCode).toEqual(StatusCodes.FORBIDDEN)
      expect(sessionToken).not.toBeDefined()
    })

    it('returns forbidden error if user is banned', async () => {
      const response = await testServer.server.inject({
        method: 'POST',
        url: '/user/session',
        body: {
          email: BANNED_USER.email,
          password: 'secret' // valid user password
        }
      })

      const { sessionToken } = JSON.parse(response.body)

      expect(response.statusCode).toEqual(StatusCodes.FORBIDDEN)
      expect(sessionToken).not.toBeDefined()
    })
  })

  describe('get user', () => {
    it('returns user data with a valid session', async () => {
      const jwtToken = createJWT(ACTIVE_USER)

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: {
          authorization: `Bearer ${jwtToken}`
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.OK)

      const { user } = JSON.parse(response.body)
      const { username, email } = user

      expect(username).toEqual(ACTIVE_USER.username)
      expect(email).toEqual(ACTIVE_USER.email)
    })

    it('returns unauthorized error if the token is not valid', async () => {
      const invalidJwtToken = 'this is an invalid token'

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: {
          authorization: invalidJwtToken
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)

      const { username, email } = JSON.parse(response.body)

      expect(username).not.toBeDefined()
      expect(email).not.toBeDefined()

      // the token is not included in the error
      expect(response.body).not.toContain(invalidJwtToken)
    })

    it('returns unauthorized error if the token has expired', async () => {
      const previousExpiration = process.env.JWT_EXPIRATION_TIME
      process.env.JWT_EXPIRATION_TIME = '-1s'
      const expiredToken = createJWT(ACTIVE_USER)
      if (previousExpiration === undefined) {
        delete process.env.JWT_EXPIRATION_TIME
      } else {
        process.env.JWT_EXPIRATION_TIME = previousExpiration
      }

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: { authorization: `Bearer ${expiredToken}` }
      })

      expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
    })

    it('returns a not found error if the user not exist', async () => {
      const jwtToken = createJWT({
        username: 'invalid user',
        email: 'invalid_email@example.com'
      } as UserType)

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: {
          authorization: `Bearer ${jwtToken}`
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.NOT_FOUND)

      const { username, email } = JSON.parse(response.body)

      expect(username).not.toBeDefined()
      expect(email).not.toBeDefined()
    })

    it('returns a forbidden error if the user not activated', async () => {
      const jwtToken = createJWT(UNCONFIRMED_USER)

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: {
          authorization: `Bearer ${jwtToken}`
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.FORBIDDEN)

      const { username, email } = JSON.parse(response.body)

      expect(username).not.toBeDefined()
      expect(email).not.toBeDefined()
    })

    it('returns a forbidden error if the user is banned', async () => {
      const jwtToken = createJWT(BANNED_USER)

      const response = await testServer.server.inject({
        method: 'GET',
        url: '/user',
        headers: {
          authorization: `Bearer ${jwtToken}`
        }
      })

      expect(response.statusCode).toEqual(StatusCodes.FORBIDDEN)

      const { username, email } = JSON.parse(response.body)

      expect(username).not.toBeDefined()
      expect(email).not.toBeDefined()
    })
  })
})
