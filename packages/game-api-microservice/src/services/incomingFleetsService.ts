import computedBonus from 'game-engine/dist/domain/bonus/computedBonus'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import { findAllianceNames } from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
import independentGarrison from 'game-engine/dist/domain/units/independentGarrison'

import findPlayer from './findPlayer'
import cleanIncomingFleetFields from '../utils/cleanIncomingFleetFields'
import cleanForeignUnitsFields from '../utils/cleanForeignUnitsFields'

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

// Flights of other players heading to or leaving the watched planets and units of other players
// already there (in orbit or on the surface). Units of deleted players are independent garrisons.
async function getIncomingFleets(username: string, universeName: string) {
  const player = await findPlayer(username, universeName)
  const playerId = player._id.toString()
  const { principal, colonies } = player.planets
  const ownedPlanets = [principal, ...colonies].map((planet) => planet._id.toString())

  const watchedPlanets = await findWatchedPlanets(playerId, ownedPlanets)
  const fleets = await fleetRepository.findFlightsOfOthers(watchedPlanets, playerId)
  const orbits = await fleetRepository.findForeignOrbits(watchedPlanets, playerId)
  const garrisons = (await playerUnitsRepository.findForeignUnits(watchedPlanets, playerId)).filter(
    (garrison) => garrison.planet && garrison.units.some(({ amount }) => amount > 0)
  )

  const otherPlayerIds = [
    ...new Set([
      ...fleets.map((fleet) => fleet.playerId),
      ...orbits.map((fleet) => fleet.playerId),
      ...garrisons.flatMap((garrison) => (garrison.player ? [garrison.player._id.toString()] : []))
    ])
  ]
  const usernames = await playerRepository.findUsernames(otherPlayerIds, player.universeId)
  const allianceNames = await findAllianceNames(player.universeId, [playerId, ...otherPlayerIds])
  const playerAlliance = allianceNames.get(playerId)

  function otherPlayer(otherPlayerId: string | undefined, npcIndex: number) {
    const username = otherPlayerId && usernames.get(otherPlayerId)
    if (!otherPlayerId || !username) {
      return { username: independentGarrison(npcIndex), isAllied: false }
    }
    const allianceName = allianceNames.get(otherPlayerId)
    return { username, allianceName, isAllied: !!playerAlliance && allianceName === playerAlliance }
  }

  const canDetectInvisibleUnits = !!computedBonus(player.perks, 'STEALTH_FLEETS_DETECTION_BONUS')

  const orbitUnits = orbits.map((fleet, index) =>
    cleanForeignUnitsFields(
      {
        id: fleet._id.toString(),
        planet: fleet.toPlanet,
        units: fleet.units,
        resources: fleet.resources
      },
      player,
      otherPlayer(fleet.playerId, index),
      canDetectInvisibleUnits
    )
  )
  const surfaceUnits = garrisons.map((garrison, index) =>
    cleanForeignUnitsFields(
      { id: garrison._id.toString(), planet: garrison.planet, units: garrison.units },
      player,
      otherPlayer(garrison.player?._id.toString(), orbits.length + index),
      canDetectInvisibleUnits
    )
  )

  return {
    fleets: fleets.map((fleet, index) => {
      // a flight between two watched planets is shown as incoming
      const isIncoming = watchedPlanets.includes(fleet.toPlanet._id.toString())
      return cleanIncomingFleetFields(
        fleet,
        player,
        otherPlayer(fleet.playerId, index),
        isIncoming ? 'incoming' : 'outgoing',
        canDetectInvisibleUnits
      )
    }),
    foreignUnits: [...orbitUnits, ...surfaceUnits]
  }
}

const incomingFleetsService = {
  getIncomingFleets
}

export default incomingFleetsService
