import type { JSX } from 'react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { PlayerType } from 'game-api-microservice/src/types/Player'
import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { UnitType } from 'game-api-microservice/src/types/Unit'

import formatCoordinatesLabel from '../utils/formatPlanetCoordinates'
import { useAuthorization } from './AuthorizationContext'
import { createPlayer, getPlayer } from '../endpoints/game/playerEndpoints'
import { getCreatePlayerTaskId, isPlayerNotFound } from '../utils/apiErrors'

const initialContext = {
  player: undefined,
  selectedPlanet: undefined,
  selectPlanet: () => {},
  loadPlayer: () => Promise.resolve({ player: {} as PlayerType }),
  createNewPlayer: () => Promise.resolve(),
  isPlayerLoading: true,
  createPlayerTaskId: '',
  units: [],
  raceUnits: [],
  planetUnits: []
}

type playerContextValue = {
  player?: PlayerType
  selectedPlanet?: PlanetType
  selectPlanet: (coordinates: string) => void
  loadPlayer: () => Promise<{ player: PlayerType } | undefined>
  createNewPlayer: (raceName: string) => Promise<void>
  isPlayerLoading: boolean
  createPlayerTaskId?: string
  units: UnitType[]
  raceUnits: UnitType[]
  planetUnits: UnitType[]
}

const playerContext = createContext<playerContextValue>(initialContext)

function usePlayer() {
  const context = useContext(playerContext)

  if (!context) {
    throw new Error('usePlayer should be within PlayerContext Provider')
  }

  return context
}

type PlayerProviderProps = {
  children: JSX.Element | JSX.Element[]
}

function PlayerProvider({ children }: PlayerProviderProps) {
  const { sessionToken } = useAuthorization()

  const [pendingQueueWork, setPendingQueueWork] = useState(false)
  const [selection, selectPlanet] = useState('')
  const [player, setPlayer] = useState<PlayerType>()
  const [createPlayerTaskId, setCreatePlayerTaskId] = useState<string>()
  const [isPlayerLoading, setIsPlayerLoading] = useState(true)

  // logout
  useEffect(() => {
    if (!sessionToken) {
      selectPlanet('')
      setPlayer(undefined)
    }
  }, [sessionToken])

  const loadPlayer = useCallback(async () => {
    if (sessionToken) {
      const response = await getPlayer().catch((error) => {
        // without a player, the server says if it was already ordered (e.g. before a reload)
        if (isPlayerNotFound(error)) {
          setCreatePlayerTaskId(getCreatePlayerTaskId(error))
        }
        throw error
      })
      const { player } = response.data

      setPendingQueueWork(response.data.pendingQueueWork)
      selectPlanet((current) =>
        current &&
        player.planets.colonies.some(
          (planet) => formatCoordinatesLabel(planet.coordinates) === current
        )
          ? current
          : ''
      )
      setPlayer(player)
      setIsPlayerLoading(false)

      return { player }
    }
  }, [sessionToken])

  // The queue edit and its first start commit separately. This also covers a
  // page reload between a finish and the start of the next item.
  useEffect(() => {
    if (!pendingQueueWork || !player) {
      return
    }
    const timer = setTimeout(() => {
      void loadPlayer()
    }, 1000)
    return () => clearTimeout(timer)
  }, [pendingQueueWork, player, loadPlayer])

  const createNewPlayer = useCallback(async (raceName: string) => {
    const response = await createPlayer(raceName)

    const { taskId } = response.data.task

    setCreatePlayerTaskId(taskId)
  }, [])

  // Keep the address across refreshes, never a stale copy of a colony.
  const selectedPlanet =
    (selection &&
      player?.planets.colonies.find(
        (planet) => formatCoordinatesLabel(planet.coordinates) === selection
      )) ||
    player?.planets.principal

  const planetUnits = selectedPlanet?.units || []
  const raceUnits = player?.race.units || []

  const units = [...planetUnits, ...raceUnits]

  const value = {
    player,
    selectedPlanet,
    selectPlanet,
    loadPlayer,
    createNewPlayer,
    isPlayerLoading,
    createPlayerTaskId,
    units,
    raceUnits,
    planetUnits
  }

  return <playerContext.Provider value={value}>{children}</playerContext.Provider>
}

export { usePlayer, PlayerProvider }
