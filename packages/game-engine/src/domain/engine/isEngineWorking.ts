const MAX_TIME_WITHOUT_PROGRESS = 10_000

type EngineProgress = {
  lastProcessedTime: number
  processingLockExpiresAt?: number | null
}

// The engine completes its clock every second, also without tasks. While it works on slow or old
// seconds the clock can be behind, but it renews its lock. An engine that is stopped, or blocked by
// a task that always fails, does neither.
function isEngineWorking(
  { lastProcessedTime, processingLockExpiresAt }: EngineProgress,
  now: number
): boolean {
  const isProcessing = Boolean(processingLockExpiresAt && processingLockExpiresAt > now)
  const isUpToDate = now - lastProcessedTime <= MAX_TIME_WITHOUT_PROGRESS

  return isProcessing || isUpToDate
}

export default isEngineWorking
