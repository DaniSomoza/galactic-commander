import { RateLimitOptions } from '@fastify/rate-limit'

// limits per client IP to prevent brute force attacks and mass account creation
const FIFTEEN_MINUTES = 15 * 60 * 1_000
const ONE_HOUR = 60 * 60 * 1_000

export const LOGIN_RATE_LIMIT: RateLimitOptions = {
  max: 10,
  timeWindow: FIFTEEN_MINUTES
}

export const REGISTER_RATE_LIMIT: RateLimitOptions = {
  max: 5,
  timeWindow: ONE_HOUR
}

export const ACTIVATE_USER_RATE_LIMIT: RateLimitOptions = {
  max: 10,
  timeWindow: FIFTEEN_MINUTES
}
