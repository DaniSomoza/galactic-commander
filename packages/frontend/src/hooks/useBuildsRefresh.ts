import { useEffect } from 'react'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import getActiveBuilds from '../utils/getActiveBuilds'

// The engine finishes a build after its second: load the player a moment later
const BUILD_REFRESH_DELAY = 2_000
// the browser runs a longer timer at once
const MAX_TIMER = 2 ** 31 - 1

// Loads the player once when the next build of these planets ends. If the engine is late, or the
// request fails, the refresh of FleetsOverview shows the result some seconds later.
function useBuildsRefresh(planets: PlanetType[], loadPlayer: () => Promise<unknown>) {
  // Infinity without builds. It does not change while the same build is late, so there is no loop.
  const nextEnd = Math.min(
    ...planets.flatMap(getActiveBuilds).map(({ executeTaskAt }) => executeTaskAt)
  )

  useEffect(() => {
    const delay = Math.max(nextEnd - Date.now(), 0) + BUILD_REFRESH_DELAY
    if (delay > MAX_TIMER) {
      return
    }
    const timer = setTimeout(() => {
      loadPlayer().catch(() => undefined)
    }, delay)
    return () => clearTimeout(timer)
  }, [nextEnd, loadPlayer])
}

export default useBuildsRefresh
