import { useCallback, useState } from 'react'

import getSecond from 'game-engine/src/domain/shared/getSecond'

import usePolling from './usePolling'

// Whole seconds left until the given time (never negative).
function secondsUntil(executeTaskAt: number) {
  return Math.max(0, Math.floor((executeTaskAt - getSecond(Date.now())) / 1_000))
}

function useCountdown(executeTaskAt: number): number {
  const [countdown, setCountdown] = useState<number>(() => secondsUntil(executeTaskAt))

  const updateCountdown = useCallback(() => {
    setCountdown(secondsUntil(executeTaskAt))
  }, [executeTaskAt])

  usePolling(updateCountdown)

  return countdown
}

export default useCountdown
