import type { JSX } from 'react'
import { createContext, useContext, useEffect, useState } from 'react'

import { RaceType } from 'game-api-microservice/src/types/Race'

import { getGameInfo } from '../endpoints/game/gameEndpoints'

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
    async function loadGameInfo() {
      const { data: gameInfo } = await getGameInfo()

      const { races } = gameInfo

      setRaces(races)
    }

    loadGameInfo()
  }, [])

  const value = {
    races
  }

  return <gameInfoContext.Provider value={value}>{children}</gameInfoContext.Provider>
}

export { useGameInfo, GameInfoProvider }
