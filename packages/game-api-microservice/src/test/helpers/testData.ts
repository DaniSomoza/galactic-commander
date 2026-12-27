import { createJWT } from 'auth-microservice/dist/lib/jwt'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'
import PlayerUnitsModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import { IPlanetCoordinates } from 'game-engine/dist/domain/types/IPlanet'

export function getTestAuthHeader(
  username = PLAYER_TEST_1_PIRATE.user.username,
  email = PLAYER_TEST_1_PIRATE.user.email
) {
  const userData = {
    username,
    email,
    language: 'english' as const,
    isActivated: true,
    isAdmin: false,
    isBanned: false
  }

  return `Bearer ${createJWT(userData)}`
}

export async function getTestPlayer() {
  const player = await playerRepository.findPlayerByUsername(PLAYER_TEST_1_PIRATE.user.username)

  return { player: player! }
}

export async function addTestUnitsToPlanet(
  coordinates: IPlanetCoordinates,
  units: { unitName: string; amount: number }[]
) {
  const { player } = await getTestPlayer()
  const planet = await planetRepository.findPlanetByCoordinates(coordinates)
  const allUnits = await unitRepository.findUnits()

  const playerUnits = new PlayerUnitsModel({
    player,
    planet,
    units: units.map(({ unitName, amount }) => ({
      unit: allUnits.find((unit) => unit.name === unitName)!,
      amount
    }))
  })

  return playerUnits.save()
}
