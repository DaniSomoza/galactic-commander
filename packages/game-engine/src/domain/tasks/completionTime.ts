import GameEngineError from '../errors/GameEngineError'
import getSecond from '../shared/getSecond'

// Fractional build times and same-second completions are valid. Check before rounding.
export default function completionTime(
  second: number,
  duration: number,
  code: 'INVALID_RESEARCH_DURATION' | 'INVALID_BUILD_DURATION' | 'INVALID_FLEET_DURATION'
) {
  const at = tryCompletionTime(second, duration)
  if (at === null) {
    throw new GameEngineError(code)
  }
  return at
}

export function tryCompletionTime(second: number, duration: number) {
  const end = second + duration
  if (
    !Number.isFinite(duration) ||
    duration < 0 ||
    !Number.isSafeInteger(second) ||
    second < 0 ||
    end > Number.MAX_SAFE_INTEGER
  ) {
    return null
  }
  return getSecond(end)
}
