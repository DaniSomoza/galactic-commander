import { useCallback, useRef, useState } from 'react'

import { ForeignUnitsType, IncomingFleetType } from 'game-api-microservice/src/types/Fleets'

import { getIncomingFleets } from '../endpoints/game/fleetsEndpoints'

// Fleets of other players heading to or leaving planets the player owns or has units on, and
// units of other players already there (in orbit or on the surface).
function useIncomingFleets() {
  const [incomingFleets, setIncomingFleets] = useState<IncomingFleetType[]>([])
  const [foreignUnits, setForeignUnits] = useState<ForeignUnitsType[]>([])

  const lastRequest = useRef(0)

  // Errors reach the caller. A response older than the last request is ignored.
  const loadIncomingFleets = useCallback(async () => {
    const request = ++lastRequest.current
    const response = await getIncomingFleets()
    if (request === lastRequest.current) {
      setIncomingFleets(response.data.fleets)
      setForeignUnits(response.data.foreignUnits)
    }
  }, [])

  return { incomingFleets, foreignUnits, loadIncomingFleets }
}

export default useIncomingFleets
