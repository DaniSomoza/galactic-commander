import axios from 'axios'

import type { bodyErrorResponse } from 'auth-microservice/src/errors/AppError'

// undefined if the server did not answer
export function getErrorStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

function getErrorBody(error: unknown) {
  return axios.isAxiosError<Partial<bodyErrorResponse>>(error) ? error.response?.data : undefined
}

// A proxy can answer 403 or 404 during a deployment. Only the error of our API is an answer.
function isApiError(error: unknown, status: number, message: string) {
  return getErrorStatus(error) === status && getErrorBody(error)?.error === message
}

export function isPlayerNotFound(error: unknown) {
  return isApiError(error, 404, 'player not found')
}

// The last order to create the player, if there is no player yet.
export function getCreatePlayerTaskId(error: unknown): string | undefined {
  return isPlayerNotFound(error) ? getErrorBody(error)?.details?.taskId : undefined
}

// The token is valid, but its user cannot play any more.
export function isUserRejected(error: unknown) {
  return (
    isApiError(error, 403, 'user banned') ||
    isApiError(error, 403, 'user not activated') ||
    isApiError(error, 404, 'user not found')
  )
}

const AUTH_ERRORS: Record<string, string> = {
  'invalid credentials': 'AUTH_ERROR_CREDENTIALS',
  'user not activated': 'AUTH_ERROR_NOT_ACTIVATED',
  'user banned': 'AUTH_ERROR_BANNED',
  'email not allowed': 'AUTH_ERROR_EMAIL_NOT_ALLOWED',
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
