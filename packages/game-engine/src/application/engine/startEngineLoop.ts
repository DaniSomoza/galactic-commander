import { logger, failureContext } from '../../infrastructure/logging/engineLogger'
// Runs the engine cycle every interval. A cycle never starts before the previous one has finished
// (a slow cycle delays the next one instead of overlapping it). Errors are logged and the loop
// continues. stop() waits for the current cycle to finish.
function startEngineLoop(cycle: () => Promise<void>, interval: number) {
  let isRunning = true
  let wakeUp: () => void = () => {}

  const sleep = (time: number) =>
    new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, time)
      wakeUp = () => {
        clearTimeout(timeout)
        resolve()
      }
    })

  const loop = async () => {
    while (isRunning) {
      const startTime = new Date().getTime()

      try {
        await cycle()
      } catch (error) {
        logger.error({ event: 'loop_failed', ...failureContext(error) })
      }

      const elapsedTime = new Date().getTime() - startTime

      if (isRunning) {
        await sleep(Math.max(0, interval - elapsedTime))
      }
    }
  }

  const loopFinished = loop()

  return {
    stop: async () => {
      isRunning = false
      wakeUp()
      await loopFinished
    }
  }
}

export default startEngineLoop
