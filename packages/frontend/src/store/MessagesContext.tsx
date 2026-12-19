import type { JSX } from 'react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { MessageType } from 'game-api-microservice/src/types/Message'

import * as messagesEndpoints from '../endpoints/game/messagesEndpoints'
import { useGameInfo } from './GameInfoContext'
import { usePlayer } from './PlayerContext'

const initialContext = {
  messages: [],
  unreadMessages: 0,
  isMessagesLoading: true,
  loadMessages: () => Promise.resolve(),
  markMessagesAsRead: () => Promise.resolve(),
  deleteMessages: () => Promise.resolve()
}

type messagesContextValue = {
  messages: MessageType[]
  unreadMessages: number
  isMessagesLoading: boolean
  loadMessages: () => Promise<void>
  markMessagesAsRead: (messageIds: string[]) => Promise<void>
  deleteMessages: (messageIds: string[]) => Promise<void>
}

const MESSAGES_POLLING_INTERVAL = 30_000 // 30 seconds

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

function MessagesProvider({ children }: MessagesProviderProps) {
  const { selectedUniverse } = useGameInfo()
  const { player } = usePlayer()

  const [messages, setMessages] = useState<MessageType[]>([])
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [isMessagesLoading, setIsMessagesLoading] = useState(true)

  const universeName = selectedUniverse?.name

  const loadMessages = useCallback(async () => {
    if (universeName) {
      const response = await messagesEndpoints.getMessages(universeName)
      setMessages(response.data.messages)
      setUnreadMessages(response.data.unreadMessages)
      setIsMessagesLoading(false)
    }
  }, [universeName])

  const markMessagesAsRead = useCallback(
    async (messageIds: string[]) => {
      if (universeName && messageIds.length > 0) {
        const response = await messagesEndpoints.markMessagesAsRead(universeName, messageIds)
        setMessages(response.data.messages)
        setUnreadMessages(response.data.unreadMessages)
      }
    },
    [universeName]
  )

  const deleteMessages = useCallback(
    async (messageIds: string[]) => {
      if (universeName && messageIds.length > 0) {
        const response = await messagesEndpoints.deleteMessages(universeName, messageIds)
        setMessages(response.data.messages)
        setUnreadMessages(response.data.unreadMessages)
      }
    },
    [universeName]
  )

  // messages are loaded when the player is loaded or updated (example: a fleet arrives)
  const hasPlayer = !!player

  useEffect(() => {
    if (hasPlayer) {
      loadMessages()
    }
  }, [hasPlayer, player, loadMessages])

  // scheduled tasks can fail at any moment (example: a scheduled fleet without units),
  // so new messages are checked periodically
  useEffect(() => {
    if (!hasPlayer) {
      return
    }

    const intervalId = setInterval(() => {
      loadMessages().catch(() => {
        // ignore network errors, the messages will be loaded again in the next interval
      })
    }, MESSAGES_POLLING_INTERVAL)

    return () => clearInterval(intervalId)
  }, [hasPlayer, loadMessages])

  const value = {
    messages,
    unreadMessages,
    isMessagesLoading,
    loadMessages,
    markMessagesAsRead,
    deleteMessages
  }

  return <messagesContext.Provider value={value}>{children}</messagesContext.Provider>
}

export { useMessages, MessagesProvider }
