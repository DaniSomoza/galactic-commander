import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
export async function findPlayerWithUniverse(username: string, universeName: string) {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const player = await playerRepository.findPlayerByUsername(username, universe._id.toString())

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  return { player, universe }
}

export default async function findPlayer(username: string, universeName: string) {
  const { player } = await findPlayerWithUniverse(username, universeName)
  return player
}
