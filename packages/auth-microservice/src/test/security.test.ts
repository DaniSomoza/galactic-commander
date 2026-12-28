import StatusCodes from 'http-status-codes'

import Server from '../configuration/Server'
import authRoutes from '../routes/authRoutes'
import { LOGIN_RATE_LIMIT, REGISTER_RATE_LIMIT } from '../configuration/rateLimit'
import { createJWT, getJWTSecret } from '../lib/jwt'
import { ACTIVE_USER } from './mocks/userMocks'

// a server with the rate limits enabled (like in production)
async function createRateLimitedServer() {
  const server = new Server({ logger: false })
  await server.configureRateLimit()
  server.addRoutes(authRoutes)
  await server.server.ready()
  return server
}

describe('auth security', () => {
  describe('JWT secret', () => {
    const jwtSecret = process.env.JWT_SECRET

    afterEach(() => {
      process.env.JWT_SECRET = jwtSecret
    })

    it('throws an error if the JWT secret is not defined', () => {
      delete process.env.JWT_SECRET

      expect(() => getJWTSecret()).toThrow('the JWT_SECRET environment variable is required')
      expect(() => createJWT(ACTIVE_USER)).toThrow()
    })

    it('rejects a weak JWT secret only in production', () => {
      const nodeEnv = process.env.NODE_ENV
      process.env.JWT_SECRET = '12345'
      expect(getJWTSecret()).toEqual('12345')

      process.env.NODE_ENV = 'production'
      try {
        expect(() => getJWTSecret()).toThrow('at least 32 characters in production')

        process.env.JWT_SECRET = 'a'.repeat(32)
        expect(getJWTSecret()).toEqual('a'.repeat(32))
      } finally {
        process.env.NODE_ENV = nodeEnv
      }
    })

    it('returns the JWT secret', () => {
      expect(getJWTSecret()).toEqual(jwtSecret)
    })
  })

  describe('rate limits', () => {
    it('limits the login attempts per IP', async () => {
      const server = await createRateLimitedServer()

      const login = (remoteAddress: string) =>
        server.server.inject({
          method: 'POST',
          url: '/user/session',
          remoteAddress,
          body: { email: ACTIVE_USER.email, password: 'invalid secret' }
        })

      for (let attempt = 0; attempt < (LOGIN_RATE_LIMIT.max as number); attempt++) {
        const response = await login('10.0.0.1')
        expect(response.statusCode).toEqual(StatusCodes.UNAUTHORIZED)
      }

      const blockedResponse = await login('10.0.0.1')

      expect(blockedResponse.statusCode).toEqual(StatusCodes.TOO_MANY_REQUESTS)
      expect(JSON.parse(blockedResponse.body).error).toEqual('too many requests')

      // other IPs are not blocked
      const otherIpResponse = await login('10.0.0.2')
      expect(otherIpResponse.statusCode).toEqual(StatusCodes.UNAUTHORIZED)

      await server.server.close()
    })

    it('limits the account creation per IP', async () => {
      const server = await createRateLimitedServer()

      const register = (index: number) =>
        server.server.inject({
          method: 'POST',
          url: '/user',
          remoteAddress: '10.0.0.3',
          // invalid data: the requests are counted even if they fail
          body: { email: `invalid-email-${index}`, password: 'valid-password', username: 'user' }
        })

      for (let index = 0; index < (REGISTER_RATE_LIMIT.max as number); index++) {
        const response = await register(index)
        expect(response.statusCode).toEqual(StatusCodes.BAD_REQUEST)
      }

      const blockedResponse = await register(REGISTER_RATE_LIMIT.max as number)

      expect(blockedResponse.statusCode).toEqual(StatusCodes.TOO_MANY_REQUESTS)

      await server.server.close()
    })

    it('does not limit the routes without rate limit (get user)', async () => {
      const server = await createRateLimitedServer()

      const jwtToken = createJWT(ACTIVE_USER)

      for (let attempt = 0; attempt < (LOGIN_RATE_LIMIT.max as number) + 2; attempt++) {
        const response = await server.server.inject({
          method: 'GET',
          url: '/user',
          remoteAddress: '10.0.0.4',
          headers: { authorization: `Bearer ${jwtToken}` }
        })

        expect(response.statusCode).toEqual(StatusCodes.OK)
      }

      await server.server.close()
    })
  })
})
