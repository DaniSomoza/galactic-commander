import { useCallback, useEffect, useRef } from 'react'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

const CONQUEST_REFRESH_DELAY = 2_000
const CONQUEST_REFRESH_INTERVAL = 15_000

// Keeps the conquests of the planets up to date. Returns the callback for the end of a countdown.
function useConquestRefresh(planets: PlanetType[], refreshPlanets: () => Promise<void>) {
  // The engine settles a conquest after its last second: reload a moment later.
  const conquestRefresh = useRef<ReturnType<typeof setTimeout>>(undefined)
  const refreshAfterConquest = useCallback(() => {
    clearTimeout(conquestRefresh.current)
    conquestRefresh.current = setTimeout(refreshPlanets, CONQUEST_REFRESH_DELAY)
  }, [refreshPlanets])
  useEffect(() => () => clearTimeout(conquestRefresh.current), [refreshPlanets])

  // The engine can be late, and a conquest can be cancelled before its end.
  const hasConquests = planets.some(({ conquests }) => conquests?.length)
  useEffect(() => {
    if (!hasConquests) {
      return
    }
    const timer = setInterval(() => {
      // Keep the last data after an error and try again in the next interval.
      refreshPlanets().catch(() => undefined)
    }, CONQUEST_REFRESH_INTERVAL)
    return () => clearInterval(timer)
  }, [hasConquests, refreshPlanets])

  return refreshAfterConquest
}

export default useConquestRefresh
