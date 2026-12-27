export type ServerHealth = 'OK' | 'WARNING' | 'CRITICAL'

// The lag is measured in whole seconds. Up to 2 is normal: the engine works once per second.
export const NORMAL_LAG = 2_000
const CRITICAL_LAG = 30_000

// The first attempts can fail for a temporary reason, like the database.
export const REPEATED_FAILURES = 3

function getServerHealth(lagMs: number, hasRepeatedFailures: boolean): ServerHealth {
  if (lagMs > CRITICAL_LAG || hasRepeatedFailures) {
    return 'CRITICAL'
  }
  return lagMs > NORMAL_LAG ? 'WARNING' : 'OK'
}

export default getServerHealth
