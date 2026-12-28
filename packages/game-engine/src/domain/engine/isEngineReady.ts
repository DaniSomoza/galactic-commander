// release.sh waits this time before each check (ENGINE_CHECK_SECONDS), so a new clock can only come
// from the engine that has just started, not from the previous one.
const MAX_DELAY = 5_000

// The engine has recovered the time that it was stopped, so the game can open. A valid lock is not
// enough: it can be of a slow recovery, or of an engine that was killed.
function isEngineReady(lastProcessedTime: number, now: number): boolean {
  return now - lastProcessedTime <= MAX_DELAY
}

export default isEngineReady
