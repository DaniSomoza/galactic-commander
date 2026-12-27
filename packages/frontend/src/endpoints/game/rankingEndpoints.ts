import { getRankingResponseType } from 'game-api-microservice/src/types/Ranking'
import { RANKING_PATH } from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export function getRanking(page: number) {
  return Api.get<getRankingResponseType>(`${gameBaseEndpoint}${RANKING_PATH}?page=${page}`)
}
