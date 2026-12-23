import computedBonus from 'game-engine/dist/domain/bonus/computedBonus'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import { findAllianceNames } from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'

import findPlayer from './findPlayer'
import cleanIncomingFleetFields from '../utils/cleanIncomingFleetFields'

// The planets the player can watch: owned planets and planets with any of its units
// (on the surface or in an orbit). Exploring a planet or an ally alone does not count.
async function findWatchedPlanets(playerId: string, ownedPlanets: string[]) {
  const watched = new Set(ownedPlanets)

  for (const garrison of await playerUnitsRepository.findPlayerUnits(playerId)) {
    if (garrison.planet && garrison.units.some(({ amount }) => amount > 0)) {
      watched.add(garrison.planet._id.toString())
    }
  }

  for (const fleet of await fleetRepository.findFleetsByPlayerId(playerId)) {
    if (fleet.isStationed && fleet.toPlanet) {
      watched.add(fleet.toPlanet._id.toString())
    }
  }

  return [...watched]
}

async function getIncomingFleets(username: string, universeName: string) {
  const player = await findPlayer(username, universeName)
  const playerId = player._id.toString()
  const { principal, colonies } = player.planets
  const ownedPlanets = [principal, ...colonies].map((planet) => planet._id.toString())

  const watchedPlanets = await findWatchedPlanets(playerId, ownedPlanets)
  const fleets = await fleetRepository.findIncoming(watchedPlanets, playerId)

  const senderIds = [...new Set(fleets.map((fleet) => fleet.playerId))]
  const usernames = await playerRepository.findUsernames(senderIds, player.universeId)
  const allianceNames = await findAllianceNames(player.universeId, [playerId, ...senderIds])
  const playerAlliance = allianceNames.get(playerId)

  const canDetectInvisibleUnits = !!computedBonus(player.perks, 'STEALTH_FLEETS_DETECTION_BONUS')

  return {
    fleets: fleets.map((fleet) => {
      const allianceName = allianceNames.get(fleet.playerId)
      const sender = {
        username: usernames.get(fleet.playerId) ?? '',
        allianceName,
        isAllied: !!playerAlliance && allianceName === playerAlliance
      }
      return cleanIncomingFleetFields(fleet, player, sender, canDetectInvisibleUnits)
    })
  }
}

const incomingFleetsService = {
  getIncomingFleets
}

export default incomingFleetsService
