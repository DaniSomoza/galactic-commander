import { useCallback, useEffect, useState } from 'react'

import { RETRY_INTERVAL } from '../constants'
import { useAuthorization } from '../store/AuthorizationContext'
import { usePlayer } from '../store/PlayerContext'
import { isPlayerNotFound } from '../utils/apiErrors'

type PlayerStatus = 'LOADING' | 'READY' | 'MISSING' | 'ERROR'

// Loads the player of the session. Only the answer of the server that there is no player means
// MISSING. Any other error is temporary and is tried again.
function usePlayerStatus() {
  const { sessionToken } = useAuthorization()
  const { player, loadPlayer } = usePlayer()
  // a new object for each answer, so each error programs one more attempt
  const [answer, setAnswer] = useState<{ status: PlayerStatus }>({ status: 'LOADING' })

  const load = useCallback(async () => {
    try {
      await loadPlayer()
      setAnswer({ status: 'READY' })
    } catch (error) {
      setAnswer({ status: isPlayerNotFound(error) ? 'MISSING' : 'ERROR' })
    }
  }, [loadPlayer])

  useEffect(() => {
    if (sessionToken) {
      load()
    }
  }, [sessionToken, load])

  useEffect(() => {
    if (sessionToken && answer.status === 'ERROR') {
      const timer = setTimeout(load, RETRY_INTERVAL)
      return () => clearTimeout(timer)
    }
  }, [sessionToken, answer, load])

  const status: PlayerStatus = player ? 'READY' : answer.status

  return { status, retry: load }
}

export default usePlayerStatus
