import isEngineReady from './domain/engine/isEngineReady'
import isEngineWorking from './domain/engine/isEngineWorking'
import connectToDatabase from './infrastructure/mongodb/Database'
import engineRepository from './infrastructure/mongodb/repositories/engineRepository'

// The engine has no HTTP server: its progress is in the database. This command only reads, and it
// ends with an error if the engine is not in the expected state:
//
//   node healthcheck.js          it is working (healthcheck of the container)
//   node healthcheck.js ready    it has also recovered the pending time (release.sh)
async function main() {
  await connectToDatabase()

  const state = await engineRepository.getState()
  const now = Date.now()

  if (process.argv[2] !== 'ready') {
    process.exit(isEngineWorking(state, now) ? 0 : 1)
  }

  console.log(
    `The clock of the engine is ${Math.round((now - state.lastProcessedTime) / 1_000)} s behind`
  )
  process.exit(isEngineReady(state.lastProcessedTime, now) ? 0 : 1)
}

main().catch(() => process.exit(1))
