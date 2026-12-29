import { PlayerType } from 'game-api-microservice/src/types/Player'
import { UnitType } from 'game-api-microservice/src/types/Unit'
import isCapturedShip from 'game-engine/src/domain/units/isCapturedShip'

type Unit = Pick<UnitType, 'name' | 'type'> & Partial<Pick<UnitType, 'raceName' | 'isSpecial'>>

// A ship that the player cannot build: it is of another race or of a neutral garrison, or no planet
// of the player gives it.
function isPlayerCapturedShip(unit: Unit, player: PlayerType) {
  if (unit.type === 'SPACESHIP' && unit.isSpecial) {
    return !player.planets.colonies.some(({ units }) =>
      units.some(({ name }) => name === unit.name)
    )
  }

  // the ships of the neutral garrisons have no race
  if (unit.type === 'SPACESHIP' && !unit.raceName) {
    return true
  }

  return isCapturedShip(unit, player.race.name)
}

export default isPlayerCapturedShip
