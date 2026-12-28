import jsonwebtoken, { SignOptions } from 'jsonwebtoken'

import UnauthorizedError from '../errors/Unauthorized'
import { UserType } from '../types/User'

const DEFAULT_JWT_EXPIRATION_TIME = '7d'
const PRODUCTION_SECRET_MIN_LENGTH = 32

// the secret is required: without it anybody could forge session tokens.
// The services call it on startup, so they do not start without a secret
export function getJWTSecret(): string {
  const { JWT_SECRET, NODE_ENV } = process.env

  if (!JWT_SECRET) {
    throw new Error('the JWT_SECRET environment variable is required')
  }

  // e.g. the secret of .env.example
  if (NODE_ENV === 'production' && JWT_SECRET.length < PRODUCTION_SECRET_MIN_LENGTH) {
    throw new Error(`the JWT_SECRET needs at least ${PRODUCTION_SECRET_MIN_LENGTH} characters`)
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
