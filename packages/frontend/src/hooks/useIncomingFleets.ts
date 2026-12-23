import { useCallback, useState } from 'react'

import { ForeignUnitsType, IncomingFleetType } from 'game-api-microservice/src/types/Fleets'

import { getIncomingFleets } from '../endpoints/game/fleetsEndpoints'
import { useGameInfo } from '../store/GameInfoContext'

// Fleets of other players heading to or leaving planets the player owns or has units on, and
// units of other players already there (in orbit or on the surface).
function useIncomingFleets() {
  const { selectedUniverse } = useGameInfo()
  const universeName = selectedUniverse?.name
  const [incomingFleets, setIncomingFleets] = useState<IncomingFleetType[]>([])
  const [foreignUnits, setForeignUnits] = useState<ForeignUnitsType[]>([])

  const loadIncomingFleets = useCallback(async () => {
    if (!universeName) {
      return
    }
    try {
      const response = await getIncomingFleets(universeName)
      setIncomingFleets(response.data.fleets)
      setForeignUnits(response.data.foreignUnits)
    } catch {
      // keep the last known list until the next refresh
    }
  }, [universeName])

  return { incomingFleets, foreignUnits, loadIncomingFleets }
}

export default useIncomingFleets
