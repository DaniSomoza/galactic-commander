import { AxiosResponse } from 'axios'

import {
  createPlayerResponseType,
  getPlayerResponseType
} from 'game-api-microservice/src/types/Player'
import { PLAYER_PATH } from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export async function getPlayer(): Promise<AxiosResponse<getPlayerResponseType>> {
  const getPlayerEndpoint = `${gameBaseEndpoint}${PLAYER_PATH}`

  return await Api.get<getPlayerResponseType>(getPlayerEndpoint)
}

export async function createPlayer(
  raceName: string
): Promise<AxiosResponse<createPlayerResponseType>> {
  const createPlayerEndpoint = `${gameBaseEndpoint}${PLAYER_PATH}`

  const payload = { raceName }

  return await Api.post<createPlayerResponseType, typeof payload>(createPlayerEndpoint, payload)
}
