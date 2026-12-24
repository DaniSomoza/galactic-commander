import { IPlanetDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import { findAllianceNames } from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'

import { ConquestType } from '../types/Planet'

// Public data of the active conquests of each planet. No reads if there are none.
async function findConquests(planets: IPlanetDocument[]) {
  const conquestsByPlanetId = new Map<string, ConquestType[]>()
  const underConquest = planets.filter(({ conquests }) => conquests.length > 0)
  if (!underConquest.length) {
    return conquestsByPlanetId
  }
  const playerIds = [
    ...new Set(underConquest.flatMap(({ conquests }) => conquests.map(({ playerId }) => playerId)))
  ]
  const usernames = await playerRepository.findUsernames(playerIds)
  const allianceNames = await findAllianceNames(playerIds)
  for (const { _id, conquests } of underConquest) {
    conquestsByPlanetId.set(
      _id.toString(),
      conquests.map(({ playerId, endsAt }) => ({
        conqueror: usernames.get(playerId) ?? '',
        allianceName: allianceNames.get(playerId),
        endsAt
      }))
    )
  }
  return conquestsByPlanetId
}

export default findConquests
