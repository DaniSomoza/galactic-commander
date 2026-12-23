import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

export default async function findPlayer(username: string) {
  const player = await playerRepository.findPlayerByUsername(username)

  if (!player) {
    throw new NotFoundError('invalid player', { username })
  }

  return player
}
