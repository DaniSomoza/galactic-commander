import engineRepository from './infrastructure/mongodb/repositories/engineRepository'
import { startMetrics } from './infrastructure/metrics/engineMetrics'
import { loadOpenSecond } from './infrastructure/metrics/engineStats'
import { logger, failureContext } from './infrastructure/logging/engineLogger'
import connectToDatabase, { disconnectFromDatabase } from './infrastructure/mongodb/Database'
import gameEngine from './application/engine/game-engine'
import startEngineLoop from './application/engine/startEngineLoop'

// required to avoid Mongoose Schema not registered error
import './infrastructure/mongodb/models/ResearchModel'
import './infrastructure/mongodb/models/UnitModel'
import './infrastructure/mongodb/models/FleetModel'
import './infrastructure/mongodb/models/PlayerUnitsModel'
import './infrastructure/mongodb/models/MessageModel'

const ONE_SECOND_INTERVAL = 1_000

async function main() {
  await connectToDatabase()
  await engineRepository.initialize()

  await loadOpenSecond()
  const stopMetrics = startMetrics()
  const engineLoop = startEngineLoop(gameEngine, ONE_SECOND_INTERVAL)

  // graceful shutdown (e.g. a new deploy): the current cycle finishes and releases its locks
  const shutdown = async () => {
    logger.info({ event: 'stopping' })
    await engineLoop.stop()
    await stopMetrics()
    await disconnectFromDatabase()
    process.exit(0)
  }

  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}

main().catch((error) => {
  logger.fatal({ event: 'startup_failed', ...failureContext(error) })
  process.exit(1)
})
