import type { JSX } from 'react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useMatch } from 'react-router'

import { MESSAGES_POLLING_INTERVAL } from '../constants'
import { getUnreadMessages } from '../endpoints/game/messagesEndpoints'
import useVisiblePolling from '../hooks/useVisiblePolling'
import { GAME_MESSAGES_PATH } from '../routes/routes'
import { usePlayer } from './PlayerContext'

const initialContext = {
  unreadMessages: 0,
  setUnreadMessages: () => {}
}

type messagesContextValue = {
  unreadMessages: number
  setUnreadMessages: (unreadMessages: number) => void
}

const messagesContext = createContext<messagesContextValue>(initialContext)

function useMessages() {
  const context = useContext(messagesContext)

  if (!context) {
    throw new Error('useMessages should be within MessagesContext Provider')
  }

  return context
}

type MessagesProviderProps = {
  children: JSX.Element | JSX.Element[]
}

// Only the counter. The messages belong to the inbox page, which also updates the counter.
function MessagesProvider({ children }: MessagesProviderProps) {
  const { player } = usePlayer()
  const isInboxOpen = !!useMatch(`/${GAME_MESSAGES_PATH}`)

  const [unreadMessages, setUnreadMessages] = useState(0)

  // the player object changes with every update of the game, but not its username
  const username = player?.user.username

  const loadUnreadMessages = useCallback(async (signal: AbortSignal) => {
    // after an error, the last counter is kept until the next update
    const response = await getUnreadMessages(signal).catch(() => undefined)
    if (response && !signal.aborted) {
      setUnreadMessages(response.data.unreadMessages)
    }
  }, [])

  useVisiblePolling(
    username && !isInboxOpen ? loadUnreadMessages : undefined,
    MESSAGES_POLLING_INTERVAL
  )

  // the counter of a player is never shown to the next one
  useEffect(() => () => setUnreadMessages(0), [username])

  const value = { unreadMessages, setUnreadMessages }

  return <messagesContext.Provider value={value}>{children}</messagesContext.Provider>
}

export { useMessages, MessagesProvider }
