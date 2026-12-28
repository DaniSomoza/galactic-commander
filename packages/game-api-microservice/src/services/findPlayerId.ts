import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

// Only the id: findPlayer also loads the race, the researches, the units and the planets.
export default async function findPlayerId(username: string): Promise<string> {
  const player = await playerRepository.existsByUsername(username)

  if (!player) {
    throw new NotFoundError('invalid player', { username })
  }

  return player._id.toString()
}
