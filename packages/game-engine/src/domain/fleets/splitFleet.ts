import { IFleetUnitsStats } from '../types/IFleet'
import isTransportShip from './isTransportShip'

type Entry<U> = { unit: U; amount: number }

// Take embarked units first. Surface passengers only fill the outstanding request.
export default function splitFleet<U extends IFleetUnitsStats['unit'] & { name: string }>(
  orbit: Entry<U>[],
  surface: Entry<U>[],
  selected: Entry<{ name: string }>[]
) {
  const stillNeeded = new Map(selected.map(({ unit, amount }) => [unit.name, amount]))

  function takeRequestedUnits(entries: Entry<U>[]) {
    const remaining: Entry<U>[] = []
    for (const { unit, amount } of entries) {
      const requested = stillNeeded.get(unit.name) ?? 0
      const taken = Math.min(requested, amount)
      stillNeeded.set(unit.name, requested - taken)
      if (amount > taken) {
        remaining.push({ unit, amount: amount - taken })
      }
    }
    return remaining
  }

  const aboard = takeRequestedUnits(orbit)
  const onSurface = takeRequestedUnits(surface)
  // Without a ship to maintain the orbit, its document and cargo travel with the departure.
  const reuse = orbit.length > 0 && !aboard.some(isTransportShip)
  return { aboard, surface: onSurface, reuse }
}
