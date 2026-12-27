import { IUnit } from '../types/IUnit'

const CAPTURED_PREFIX = 'CAPTURED_'

export function getCapturedName(unitName: string) {
  return CAPTURED_PREFIX + unitName
}

export function isCapturedName(unitName: string) {
  return unitName.startsWith(CAPTURED_PREFIX)
}

// The name of the ship before it was captured. The other names do not change.
export function getOriginalName(unitName: string) {
  return isCapturedName(unitName) ? unitName.slice(CAPTURED_PREFIX.length) : unitName
}

// A captured ship is another unit, so fleets, orders and battles never mix it with the original.
// It uses no energy and cannot be captured again. Without a
// race, nobody can build it.
export function createCapturedUnit(unit: IUnit): IUnit {
  return {
    ...unit,
    name: getCapturedName(unit.name),
    raceName: undefined,
    energyCost: 0,
    isCapturable: false
  }
}
