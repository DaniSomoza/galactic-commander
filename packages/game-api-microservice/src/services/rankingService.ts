import { RankingPlayer } from 'game-engine/dist/domain/types/IRanking'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import rankingRepository from 'game-engine/dist/infrastructure/mongodb/repositories/rankingRepository'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import { getRankingResponseType, RankingQuery } from '../types/Ranking'

export const RANKING_PLAYERS_PER_PAGE = 20

// Every page and every player share the same ranking for a minute.
const CACHE_TIME = 60_000
let cache: { ranking: Promise<RankingPlayer[]>; expiresAt: number } | undefined

function loadRanking() {
  const now = Date.now()
  if (!cache || cache.expiresAt <= now) {
    const ranking = rankingRepository.getRanking()
    cache = { ranking, expiresAt: now + CACHE_TIME }
    ranking.catch(() => {
      cache = undefined
    })
  }
  return cache.ranking
}

async function getRanking({
  username,
  page
}: RankingQuery & { username: string }): Promise<getRankingResponseType> {
  // A new player can be missing in the shared ranking, so it does not tell who exists.
  if (!(await playerRepository.existsByUsername(username))) {
    throw new NotFoundError('invalid player', { username })
  }
  const ranking = await loadRanking()
  const index = ranking.findIndex((entry) => entry.username === username)
  const first = (page - 1) * RANKING_PLAYERS_PER_PAGE

  return {
    players: ranking
      .slice(first, first + RANKING_PLAYERS_PER_PAGE)
      .map((entry, i) => ({ position: first + i + 1, ...entry })),
    position: index === -1 ? null : index + 1,
    ownPage: index === -1 ? null : Math.floor(index / RANKING_PLAYERS_PER_PAGE) + 1,
    total: ranking.length,
    pages: Math.ceil(ranking.length / RANKING_PLAYERS_PER_PAGE)
  }
}

export default { getRanking }
