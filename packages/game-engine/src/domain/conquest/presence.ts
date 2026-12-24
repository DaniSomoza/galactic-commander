import { UnitTypes } from '../types/IUnit'

// Units of one player on a planet, in orbit or on the surface.
// Independent garrisons have no side of their own.
export type PlanetPresence = {
  side: string | null
  units: { unit: { type: UnitTypes }; amount: number }[]
}

export function sideHasUnits(presence: PlanetPresence[], side: string, types?: UnitTypes[]) {
  return presence.some(
    (group) =>
      group.side === side &&
      group.units.some(({ unit, amount }) => amount > 0 && (!types || types.includes(unit.type)))
  )
}

export function othersHaveUnits(presence: PlanetPresence[], side: string, types: UnitTypes[]) {
  return presence.some(
    (group) =>
      group.side !== side &&
      group.units.some(({ unit, amount }) => amount > 0 && types.includes(unit.type))
  )
}
