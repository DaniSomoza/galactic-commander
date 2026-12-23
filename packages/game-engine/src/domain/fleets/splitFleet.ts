import { IFleetUnitsStats } from '../types/IFleet'
import isTransportShip from './isTransportShip'

type Entry<U> = { unit: U; amount: number }

// Take embarked units first. Surface passengers only fill the outstanding request.
export default function splitFleet<U extends IFleetUnitsStats['unit'] & { name: string }>(
  orbit: Entry<U>[],
  surface: Entry<U>[],
  selected: Entry<{ name: string }>[]
) {
  const wanted = new Map(selected.map(({ unit, amount }) => [unit.name, amount]))
  function remaining(entries: Entry<U>[]) {
    return entries.flatMap(({ unit, amount }) => {
      const need = wanted.get(unit.name) ?? 0
      wanted.set(unit.name, Math.max(0, need - amount))
      return amount > need ? [{ unit, amount: amount - need }] : []
    })
  }
  const aboard = remaining(orbit)
  return {
    aboard,
    surface: remaining(surface),
    reuse: orbit.length > 0 && !aboard.some(isTransportShip)
  }
}
