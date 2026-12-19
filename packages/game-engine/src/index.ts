import connectToDatabase, { disconnectFromDatabase } from './configuration/Database'
import gameEngine from './engine/game-engine'
import startEngineLoop from './engine/startEngineLoop'

// required to avoid Mongoose Schema not registered error
import './models/ResearchModel'
import './models/UnitModel'
import './models/FleetModel'
import './models/PlayerUnitsModel'
import './models/MessageModel'

const ONE_SECOND_INTERVAL = 1_000

async function main() {
  await connectToDatabase()

  const engineLoop = startEngineLoop(gameEngine, ONE_SECOND_INTERVAL)

  // graceful shutdown (e.g. a new deploy): the current cycle finishes and releases its locks
  const shutdown = async () => {
    console.log('stopping the game engine...')
    await engineLoop.stop()
    await disconnectFromDatabase()
    process.exit(0)
  }

  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}

main().catch((error) => {
  console.error('the game engine could not start', error)
  process.exit(1)
})
