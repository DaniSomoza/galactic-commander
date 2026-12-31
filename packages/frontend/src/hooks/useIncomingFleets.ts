import { useCallback, useRef, useState } from 'react'

import {
  ConquestInSightType,
  ForeignUnitsType,
  IncomingFleetType
} from 'game-api-microservice/src/types/Fleets'

import { getIncomingFleets } from '../endpoints/game/fleetsEndpoints'
import { usePlayer } from '../store/PlayerContext'

// Fleets of other players heading to or leaving planets the player owns or has units on, and
// units of other players already there (in orbit or on the surface). Also the conquests in sight.
function useIncomingFleets() {
  const { loadPlayer } = usePlayer()
  const [incomingFleets, setIncomingFleets] = useState<IncomingFleetType[]>([])
  const [foreignUnits, setForeignUnits] = useState<ForeignUnitsType[]>([])
  const [conquests, setConquests] = useState<ConquestInSightType[]>([])

  const [isLoaded, setIsLoaded] = useState(false)
  const [isOutdated, setIsOutdated] = useState(false)

  const lastStarted = useRef(0)
  const lastFinished = useRef(0)

  // Other players can change the units of the player at any time (battles, loot...): reload the
  // player too, not only the fleets of other players. On error, keep the data but say it.
  const refreshFleets = useCallback(async () => {
    const refresh = ++lastStarted.current
    // Several refreshes can overlap: the result of one is ignored if a newer one finished before.
    // It does not wait for the newest one: with a slow server there is always another in progress.
    const finish = () => {
      const isValid = refresh > lastFinished.current
      if (isValid) {
        lastFinished.current = refresh
      }
      return isValid
    }

    try {
      await loadPlayer()
      const { data } = await getIncomingFleets()
      if (finish()) {
        setIncomingFleets(data.fleets)
        setForeignUnits(data.foreignUnits)
        setConquests(data.conquests)
        setIsLoaded(true)
        setIsOutdated(false)
      }
    } catch {
      if (finish()) {
        setIsOutdated(true)
      }
    }
  }, [loadPlayer])

  return { incomingFleets, foreignUnits, conquests, isLoaded, isOutdated, refreshFleets }
}

export default useIncomingFleets
