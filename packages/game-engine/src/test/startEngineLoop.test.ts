import startEngineLoop from '../application/engine/startEngineLoop'

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

describe('startEngineLoop', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('never starts a cycle before the previous one has finished', async () => {
    let runningCycles = 0
    let maxRunningCycles = 0
    let cycles = 0

    // slow cycles: 30ms with an interval of 10ms
    const cycle = jest.fn(async () => {
      runningCycles++
      maxRunningCycles = Math.max(maxRunningCycles, runningCycles)
      await wait(30)
      runningCycles--
      cycles++
    })

    const engineLoop = startEngineLoop(cycle, 10)

    await wait(150)
    await engineLoop.stop()

    expect(maxRunningCycles).toBe(1)
    expect(cycles).toBeGreaterThanOrEqual(2)
    expect(runningCycles).toBe(0)
  })

  it('continues after a cycle error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})

    const cycle = jest
      .fn<Promise<void>, []>()
      .mockRejectedValueOnce(new Error('test cycle error'))
      .mockResolvedValue()

    const engineLoop = startEngineLoop(cycle, 5)

    await wait(50)
    await engineLoop.stop()

    expect(cycle.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('waits the interval between cycles and stops without waiting the interval', async () => {
    const cycle = jest.fn(async () => {})

    const engineLoop = startEngineLoop(cycle, 10_000)

    await wait(20)

    const stopTime = new Date().getTime()
    await engineLoop.stop()

    expect(cycle).toHaveBeenCalledTimes(1)
    expect(new Date().getTime() - stopTime).toBeLessThan(1_000)
  })
})
