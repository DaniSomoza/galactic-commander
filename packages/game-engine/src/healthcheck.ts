import isEngineWorking from './domain/engine/isEngineWorking'
import connectToDatabase from './infrastructure/mongodb/Database'
import engineRepository from './infrastructure/mongodb/repositories/engineRepository'

// Command of the container healthcheck. The engine has no HTTP server: its progress is in the
// database. It only reads, and it ends with an error if the engine is not working.
async function main() {
  await connectToDatabase()

  const state = await engineRepository.getState()

  process.exit(isEngineWorking(state, Date.now()) ? 0 : 1)
}

main().catch(() => process.exit(1))
