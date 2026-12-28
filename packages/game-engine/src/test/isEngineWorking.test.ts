import isEngineWorking from '../domain/engine/isEngineWorking'

const NOW = 1_800_000_000_000
const HOUR = 3_600_000
const MAX_TIME_WITHOUT_PROGRESS = 10_000

describe('isEngineWorking', () => {
  it('accepts an engine without tasks that completes its clock', () => {
    const state = { lastProcessedTime: NOW - 1_000, processingLockExpiresAt: null }

    expect(isEngineWorking(state, NOW)).toBe(true)
    expect(
      isEngineWorking({ ...state, lastProcessedTime: NOW - MAX_TIME_WITHOUT_PROGRESS }, NOW)
    ).toBe(true)
  })

  it('accepts an engine that recovers old seconds and renews its lock', () => {
    const state = { lastProcessedTime: NOW - HOUR, processingLockExpiresAt: NOW + 1 }

    expect(isEngineWorking(state, NOW)).toBe(true)
  })

  it('rejects an engine with an old clock and without a valid lock', () => {
    const lastProcessedTime = NOW - MAX_TIME_WITHOUT_PROGRESS - 1

    expect(isEngineWorking({ lastProcessedTime, processingLockExpiresAt: null }, NOW)).toBe(false)
    expect(isEngineWorking({ lastProcessedTime, processingLockExpiresAt: NOW }, NOW)).toBe(false)
  })
})
