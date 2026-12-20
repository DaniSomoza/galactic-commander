import universeRepository from '../../infrastructure/mongodb/repositories/universeRepository'
import processUniverse from './processUniverse'

// one engine cycle: processes all the universes and waits until all of them are processed
async function gameEngine() {
  const universes = await universeRepository.findUniverses()

  await Promise.all(universes.map((universe) => processUniverse(universe)))
}

export default gameEngine
