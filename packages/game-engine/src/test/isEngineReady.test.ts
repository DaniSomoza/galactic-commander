import isEngineReady from '../domain/engine/isEngineReady'
import isEngineWorking from '../domain/engine/isEngineWorking'

const NOW = 1_800_000_000_000
const MINUTE = 60_000

describe('isEngineReady', () => {
  it('accepts a clock with a delay of up to 5 seconds', () => {
    expect(isEngineReady(NOW, NOW)).toBe(true)
    expect(isEngineReady(NOW - 5_000, NOW)).toBe(true)
    expect(isEngineReady(NOW - 5_001, NOW)).toBe(false)
  })

  it('rejects an engine with a valid lock that is still behind', () => {
    const lastProcessedTime = NOW - 15 * MINUTE

    expect(isEngineWorking({ lastProcessedTime, processingLockExpiresAt: NOW + MINUTE }, NOW)).toBe(
      true
    )
    expect(isEngineReady(lastProcessedTime, NOW)).toBe(false)
  })
})
