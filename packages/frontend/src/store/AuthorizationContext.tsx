import type { JSX } from 'react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { UserType, LoginResponseType } from 'auth-microservice/src/types/User'

import { RETRY_INTERVAL, SESSION_TOKEN_STORAGE_KEY } from '../constants'
import useLocalStorageState from '../hooks/useLocalStorageState'
import * as authEndpoints from '../endpoints/auth/authEndpoints'
import Api from '../endpoints/Api'
import { isUserRejected } from '../utils/apiErrors'

const initialContext = {
  sessionToken: '',
  isSessionRejected: false,
  user: undefined,
  login: () => Promise.resolve({} as LoginResponseType),
  logout: () => {}
}

type authorizationContextValue = {
  sessionToken: string
  // the server closed the session: it expired or the user cannot play any more
  isSessionRejected: boolean
  user?: UserType
  login: (email: string, password: string) => Promise<LoginResponseType>
  logout: () => void
}

const authorizationContext = createContext<authorizationContextValue>(initialContext)

function useAuthorization() {
  const context = useContext(authorizationContext)

  if (!context) {
    throw new Error('useAuthorization should be within AuthorizationContext Provider')
  }

  return context
}

type AuthorizationProviderProps = {
  children: JSX.Element | JSX.Element[]
}

function AuthorizationProvider({ children }: AuthorizationProviderProps) {
  const [sessionToken, setSessionToken] = useLocalStorageState(SESSION_TOKEN_STORAGE_KEY, '')
  const [user, setUser] = useState<UserType>()

  const [isSessionRejected, setIsSessionRejected] = useState(false)

  // Children request data in their effects, before the ones of this provider. So the token of the
  // API client changes together with the state, never in an effect.
  const changeSession = useCallback(
    (sessionToken: string, user?: UserType) => {
      Api.setSessionToken(sessionToken)
      setSessionToken(sessionToken)
      setUser(user)
    },
    [setSessionToken]
  )

  const rejectSession = useCallback(() => {
    changeSession('')
    setIsSessionRejected(true)
  }, [changeSession])

  useEffect(() => {
    Api.onSessionRejected = rejectSession
    return () => {
      Api.onSessionRejected = undefined
    }
  }, [rejectSession])

  useEffect(() => {
    if (!sessionToken || user) {
      return
    }
    let timer: ReturnType<typeof setTimeout>
    // An answer that arrives after a change of session belongs to the previous one.
    let isCurrentSession = true

    async function loadUser() {
      try {
        const response = await authEndpoints.getUser()
        if (isCurrentSession) {
          setUser(response.data.user)
        }
      } catch (error) {
        if (!isCurrentSession) {
          return
        }
        if (isUserRejected(error)) {
          rejectSession()
        } else {
          // Temporary error. A 401 is handled for every request, and closes the session.
          timer = setTimeout(loadUser, RETRY_INTERVAL)
        }
      }
    }

    loadUser()

    return () => {
      isCurrentSession = false
      clearTimeout(timer)
    }
  }, [sessionToken, user, rejectSession])

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await authEndpoints.login(email, password)

      const { sessionToken, user } = response.data

      setIsSessionRejected(false)
      changeSession(sessionToken, user)

      return { sessionToken, user }
    },
    [changeSession]
  )

  const logout = useCallback(() => {
    setIsSessionRejected(false)
    changeSession('')
  }, [changeSession])

  const value = {
    user,
    login,
    logout,
    sessionToken,
    isSessionRejected
  }

  return <authorizationContext.Provider value={value}>{children}</authorizationContext.Provider>
}

export { useAuthorization, AuthorizationProvider }
