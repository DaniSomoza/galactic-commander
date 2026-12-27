import type { JSX } from 'react'
import { createContext, useContext, useEffect, useState } from 'react'

import { RaceType } from 'game-api-microservice/src/types/Race'

import { getGameInfo } from '../endpoints/game/gameEndpoints'
import { RETRY_INTERVAL } from '../hooks/usePlayerStatus'

const initialContext = {
  races: []
}

type gameInfoContextValue = {
  races: RaceType[]
}

const gameInfoContext = createContext<gameInfoContextValue>(initialContext)

function useGameInfo() {
  const context = useContext(gameInfoContext)

  if (!context) {
    throw new Error('useGameInfo should be within GameInfoContext Provider')
  }

  return context
}

type GameInfoProviderProps = {
  children: JSX.Element | JSX.Element[]
}

function GameInfoProvider({ children }: GameInfoProviderProps) {
  const [races, setRaces] = useState<RaceType[]>([])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let isMounted = true

    async function loadGameInfo() {
      try {
        const { data: gameInfo } = await getGameInfo()
        setRaces(gameInfo.races)
      } catch {
        if (isMounted) {
          timer = setTimeout(loadGameInfo, RETRY_INTERVAL)
        }
      }
    }

    loadGameInfo()

    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [])

  const value = {
    races
  }

  return <gameInfoContext.Provider value={value}>{children}</gameInfoContext.Provider>
}

export { useGameInfo, GameInfoProvider }
