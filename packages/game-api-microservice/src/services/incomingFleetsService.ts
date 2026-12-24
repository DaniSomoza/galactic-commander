import { IPlayerDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import computedBonus from 'game-engine/dist/domain/bonus/computedBonus'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import {
  findAllianceNames,
  findSideMembers
} from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
import independentGarrison from 'game-engine/dist/domain/units/independentGarrison'

import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'

import findConquests from './findConquests'
import findPlayer from './findPlayer'
import cleanIncomingFleetFields from '../utils/cleanIncomingFleetFields'
import cleanPlanetFields from '../utils/cleanPlanetFields'
import cleanForeignUnitsFields from '../utils/cleanForeignUnitsFields'

// The planets the player can watch: owned planets and planets with any of its units
// (on the surface or in an orbit). Exploring a planet or an ally alone does not count.
async function findWatchedPlanets(playerId: string, ownedPlanets: string[]) {
  const surfaces = await playerUnitsRepository.findPlanetIdsWithUnits(playerId)
  const orbits = await fleetRepository.findOrbitPlanetIds(playerId)
  return [...new Set([...ownedPlanets, ...[...surfaces, ...orbits].map(String)])]
}

// A unit removed from the catalog is populated as null: without any other unit, there is
// nothing left to show (no empty cards with the name of the player).
function hasUnits(units: { unit: unknown; amount: number }[]) {
  return units.some(({ unit, amount }) => unit && amount > 0)
}

// An ally of the owner sees the conquest even if it has not explored the planet: then the planet
// is shown as unexplored, only with its coordinates.
async function getConquestsInSight(player: IPlayerDocument, watchedPlanets: string[]) {
  const playerId = player._id.toString()
  const planets = await planetRepository.findConquestsInSight(
    playerId,
    watchedPlanets,
    await findSideMembers(playerId)
  )
  const conquests = await findConquests(planets)
  return planets.flatMap((planet) =>
    conquests.get(planet._id.toString())!.map((conquest) => ({
      ...conquest,
      planet: cleanPlanetFields(planet, player)
    }))
  )
}

// Flights of other players heading to or leaving the watched planets and units of other players
// already there (in orbit or on the surface). Units of deleted players are independent garrisons.
async function getIncomingFleets(username: string) {
  const player = await findPlayer(username)
  const playerId = player._id.toString()
  const { principal, colonies } = player.planets
  const ownedPlanets = [principal, ...colonies].map((planet) => planet._id.toString())

  const watchedPlanets = await findWatchedPlanets(playerId, ownedPlanets)
  // a planet that no longer exists is populated as null too
  const fleets = (await fleetRepository.findFlightsOfOthers(watchedPlanets, playerId)).filter(
    (fleet) => fleet.fromPlanet && fleet.toPlanet && hasUnits(fleet.units)
  )
  const orbits = (await fleetRepository.findForeignOrbits(watchedPlanets, playerId)).filter(
    (fleet) => fleet.toPlanet && hasUnits(fleet.units)
  )
  const garrisons = (await playerUnitsRepository.findForeignUnits(watchedPlanets, playerId)).filter(
    (garrison) => garrison.planet && hasUnits(garrison.units)
  )

  const otherPlayerIds = [
    ...new Set([
      ...fleets.map((fleet) => fleet.playerId),
      ...orbits.map((fleet) => fleet.playerId),
      ...garrisons.flatMap((garrison) => (garrison.player ? [garrison.player._id.toString()] : []))
    ])
  ]
  const usernames = await playerRepository.findUsernames(otherPlayerIds)
  const allianceNames = await findAllianceNames([playerId, ...otherPlayerIds])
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
    foreignUnits: [...orbitUnits, ...surfaceUnits],
    conquests: await getConquestsInSight(player, watchedPlanets)
  }
}

const incomingFleetsService = {
  getIncomingFleets
}

export default incomingFleetsService
