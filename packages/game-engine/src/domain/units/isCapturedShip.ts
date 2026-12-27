import { IUnit } from '../types/IUnit'
import { INDEPENDENT_GARRISON_RACE } from './independentGarrison'

// The ships of another race are always captured: a player only builds the ones of its race. The
// units of the special planets have no race, and the independent garrisons never capture.
export default function isCapturedShip(
  unit: Pick<IUnit, 'type' | 'raceName'>,
  ownerRace: string | undefined
) {
  if (!ownerRace || ownerRace === INDEPENDENT_GARRISON_RACE) {
    return false
  }
  return unit.type === 'SPACESHIP' && !!unit.raceName && unit.raceName !== ownerRace
}
