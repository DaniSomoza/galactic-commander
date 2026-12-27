import axios from 'axios'

import type { bodyErrorResponse } from 'auth-microservice/src/errors/AppError'

// undefined if the server did not answer
export function getErrorStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

function getErrorBody(error: unknown) {
  return axios.isAxiosError<Partial<bodyErrorResponse>>(error) ? error.response?.data : undefined
}

// A 404 of a proxy is not enough to say that the user has no player.
export function isPlayerNotFound(error: unknown) {
  return getErrorStatus(error) === 404 && getErrorBody(error)?.error === 'player not found'
}

const AUTH_ERRORS: Record<string, string> = {
  'invalid credentials': 'AUTH_ERROR_CREDENTIALS',
  'user not activated': 'AUTH_ERROR_NOT_ACTIVATED',
  'user banned': 'AUTH_ERROR_BANNED',
  'invalid activation code': 'AUTH_ERROR_ACTIVATION_CODE',
  'user already activated': 'AUTH_ERROR_ALREADY_ACTIVATED'
}

const INVALID_FIELDS: Record<string, string> = {
  email: 'AUTH_ERROR_EMAIL',
  username: 'AUTH_ERROR_USERNAME',
  password: 'AUTH_ERROR_PASSWORD'
}

const REPEATED_FIELDS: Record<string, string> = {
  email: 'AUTH_ERROR_EMAIL_USED',
  username: 'AUTH_ERROR_USERNAME_USED'
}

// Translation key of an error of the auth service.
export function getAuthErrorKey(error: unknown): string {
  const status = getErrorStatus(error)
  const body = getErrorBody(error)

  if (status === undefined) {
    return 'AUTH_ERROR_CONNECTION'
  }
  if (status === 429) {
    return 'AUTH_ERROR_TOO_MANY_REQUESTS'
  }
  // Joi details have the path of the invalid field, and a conflict has the repeated key
  const invalidField = status === 400 ? body?.details?.[0]?.path?.[0] : undefined
  const [repeatedField] = Object.keys(body?.details?.keyPattern ?? {})
  return (
    INVALID_FIELDS[invalidField] ??
    REPEATED_FIELDS[repeatedField] ??
    AUTH_ERRORS[body?.error ?? ''] ??
    'AUTH_ERROR_UNKNOWN'
  )
}
