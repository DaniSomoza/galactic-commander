import jsonwebtoken, { SignOptions } from 'jsonwebtoken'

import UnauthorizedError from '../errors/Unauthorized'
import { UserType } from '../types/User'

const DEFAULT_JWT_EXPIRATION_TIME = '7d'
const MIN_PRODUCTION_SECRET_LENGTH = 32

// the secret is required: without it anybody could forge session tokens.
// The services call it on startup, so they do not start without a secret
export function getJWTSecret(): string {
  const { JWT_SECRET, NODE_ENV } = process.env

  if (!JWT_SECRET) {
    throw new Error('the JWT_SECRET environment variable is required')
  }

  // the example of the local environment is public and very short
  if (NODE_ENV === 'production' && JWT_SECRET.length < MIN_PRODUCTION_SECRET_LENGTH) {
    throw new Error(
      `the JWT_SECRET environment variable needs at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`
    )
  }

  return JWT_SECRET
}

export function createJWT(payload: UserType) {
  // e.g. '7d', '12h' (see the ms package format)
  const expiresIn = (process.env.JWT_EXPIRATION_TIME ||
    DEFAULT_JWT_EXPIRATION_TIME) as SignOptions['expiresIn']

  return jsonwebtoken.sign(payload, getJWTSecret(), { expiresIn })
}

export function verifyJWT(token: string): UserType {
  return jsonwebtoken.verify(token, getJWTSecret()) as UserType
}

export function checkSessionToken(jwtToken: string) {
  try {
    return verifyJWT(jwtToken)
  } catch {
    // the token is not included in the error details
    throw new UnauthorizedError('invalid session token', {})
  }
}

export function getJWTFromAuthHeader(authorizationHeader?: string): string {
  return authorizationHeader?.replace('Bearer ', '') || ''
}
