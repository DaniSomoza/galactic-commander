import { useCallback, useEffect, useState } from 'react'

import { useAuthorization } from '../store/AuthorizationContext'
import { usePlayer } from '../store/PlayerContext'
import { isPlayerNotFound } from '../utils/apiErrors'

export const RETRY_INTERVAL = 5_000

type PlayerStatus = 'LOADING' | 'READY' | 'MISSING' | 'ERROR'

// Loads the player of the session. Only the answer of the server that there is no player means
// MISSING. Any other error is temporary and is tried again.
function usePlayerStatus() {
  const { sessionToken } = useAuthorization()
  const { player, loadPlayer } = usePlayer()
  const [status, setStatus] = useState<PlayerStatus>('LOADING')

  const load = useCallback(async () => {
    try {
      await loadPlayer()
      setStatus('READY')
    } catch (error) {
      setStatus(isPlayerNotFound(error) ? 'MISSING' : 'ERROR')
    }
  }, [loadPlayer])

  useEffect(() => {
    if (sessionToken) {
      load()
    }
  }, [sessionToken, load])

  useEffect(() => {
    if (sessionToken && status === 'ERROR') {
      const timer = setInterval(load, RETRY_INTERVAL)
      return () => clearInterval(timer)
    }
  }, [sessionToken, status, load])

  return { status: player ? 'READY' : status, retry: load }
}

export default usePlayerStatus
