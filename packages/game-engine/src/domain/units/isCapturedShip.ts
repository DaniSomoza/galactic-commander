import { IUnit } from '../types/IUnit'

// The ships of another race are always captured: a player only builds the ones of its race. The
// units of the special planets have no race.
export default function isCapturedShip(
  unit: Pick<IUnit, 'type' | 'raceName'>,
  ownerRace: string | undefined
) {
  return unit.type === 'SPACESHIP' && !!unit.raceName && !!ownerRace && unit.raceName !== ownerRace
}
