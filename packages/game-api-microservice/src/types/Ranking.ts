import { RankingPlayer } from 'game-engine/dist/domain/types/IRanking'

export type RankingQuery = { page: number }

export type RankingPlayerType = RankingPlayer & { position: number }

export type getRankingResponseType = {
  players: RankingPlayerType[]
  // position of the player of the session. A new player can wait a minute to have it
  position: number | null
  // page of that position
  ownPage: number | null
  total: number
  pages: number
}
