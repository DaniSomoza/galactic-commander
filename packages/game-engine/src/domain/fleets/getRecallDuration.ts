const MIN_DURATION = 1_000

// A recalled fleet needs the time that it has already travelled to go back.
function getRecallDuration(startedAt: number, recalledAt: number): number {
  return Math.max(MIN_DURATION, recalledAt - startedAt)
}

export default getRecallDuration
