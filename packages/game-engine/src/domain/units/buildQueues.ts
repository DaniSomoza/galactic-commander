import { UnitTypes } from '../types/IUnit'
import { IPlanet } from '../types/IPlanet'
export const buildUnitsType: Record<UnitTypes, keyof IPlanet['unitBuild']> = {
  TROOP: 'troops',
  SPACESHIP: 'spaceships',
  DEFENSE: 'defenses'
}
