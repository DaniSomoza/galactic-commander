import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'

import { SESSION_TOKEN_STORAGE_KEY } from '../constants'
import { getErrorStatus } from '../utils/apiErrors'

const NETWORK_TIMEOUT = 10_000 // 10 seconds timeout

class Api {
  axiosInstance: AxiosInstance
  // called when the server rejects the current session (expired or invalid token)
  onSessionRejected?: () => void

  constructor() {
    this.axiosInstance = axios.create({
      timeout: NETWORK_TIMEOUT,
      headers: {
        common: {
          'Content-Type': 'application/json'
        }
      }
    })

    // The first requests of a reloaded page are sent before any React effect sets the token.
    this.setSessionToken(localStorage.getItem(SESSION_TOKEN_STORAGE_KEY) ?? '')

    this.axiosInstance.interceptors.response.use(undefined, (error) => {
      // An old response must not close a newer session.
      const sentHeader = axios.isAxiosError(error) && error.config?.headers.get('Authorization')
      if (getErrorStatus(error) === 401 && sentHeader && sentHeader === this.authHeader) {
        this.onSessionRejected?.()
      }
      return Promise.reject(error)
    })
  }

  private get authHeader() {
    return this.axiosInstance.defaults.headers.common['Authorization']
  }

  setSessionToken(sessionToken: string) {
    if (sessionToken) {
      this.axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${sessionToken}`
    } else {
      delete this.axiosInstance.defaults.headers.common['Authorization']
    }
  }

  get<R>(endpoint: string, config?: AxiosRequestConfig) {
    return this.axiosInstance.get<R>(endpoint, config)
  }

  post<R, T>(endpoint: string, payload: T, config?: AxiosRequestConfig) {
    return this.axiosInstance.post<R>(endpoint, payload, config)
  }
}

// Api exported as a singleton
export default new Api()
