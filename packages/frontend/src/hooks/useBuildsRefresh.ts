import { useEffect } from 'react'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { RETRY_INTERVAL } from '../constants'
import getActiveBuilds from '../utils/getActiveBuilds'
import waitTaskToFinish from '../utils/waitTaskToFinish'

// the browser runs a longer timer at once
const MAX_TIMER = 2 ** 31 - 1

// Loads the player when the next build of these planets finishes. Then the following one is the next.
function useBuildsRefresh(planets: PlanetType[], loadPlayer: () => Promise<unknown>) {
  const [nextBuild] = planets
    .flatMap(getActiveBuilds)
    .sort((a, b) => a.executeTaskAt - b.executeTaskAt)
  const { taskId, executeTaskAt = 0 } = nextBuild ?? {}

  useEffect(() => {
    if (!taskId) {
      return
    }
    let isCurrent = true
    let timer: ReturnType<typeof setTimeout>

    async function refresh(taskId: string) {
      try {
        await waitTaskToFinish(taskId)
        if (isCurrent) {
          await loadPlayer()
        }
      } catch {
        // temporary error, try again
        if (isCurrent) {
          timer = setTimeout(() => refresh(taskId), RETRY_INTERVAL)
        }
      }
    }

    const delay = Math.max(executeTaskAt - Date.now(), 0)
    timer = setTimeout(() => refresh(taskId), Math.min(delay, MAX_TIMER))

    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [taskId, executeTaskAt, loadPlayer])
}

export default useBuildsRefresh
