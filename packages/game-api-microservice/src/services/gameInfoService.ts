import raceRepository from 'game-engine/dist/infrastructure/mongodb/repositories/raceRepository'

import { getGameInfoResponseType } from '../types/Race'
import cleanRaceFields from '../utils/cleanRaceFields'

async function getGameInfo(): Promise<getGameInfoResponseType> {
  const races = await raceRepository.findRaces()

  return { races: races.map(cleanRaceFields) }
}

const gameInfoService = {
  getGameInfo
}

export default gameInfoService
