// Upper limits of the ranges of the histogram, in milliseconds.
export const DURATION_LIMITS = [10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000]

export function getDurationRange(durationMs: number): number {
  const range = DURATION_LIMITS.findIndex((limit) => durationMs <= limit)
  return range === -1 ? DURATION_LIMITS.length : range
}

// Approximate: the upper limit of the range that contains the percentile.
export function getPercentile(
  histogram: Record<string, number>,
  percentile: number,
  longestMs: number
): number {
  const total = Object.values(histogram).reduce((sum, amount) => sum + amount, 0)
  let accumulated = 0
  for (const [range, limit] of DURATION_LIMITS.entries()) {
    accumulated += histogram[range] ?? 0
    if (accumulated >= (total * percentile) / 100) {
      return Math.min(limit, longestMs)
    }
  }
  return longestMs
}
