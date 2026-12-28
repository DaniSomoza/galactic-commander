import { IFleetUnitsStats } from '../types/IFleet'
import getAmountOfStarFighters from './getAmountOfStarFighters'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'
import mergeUnits from './mergeUnits'

type Entry<U> = { unit: U; amount: number }

// Adds captured ships to a fleet. The fighters need a free place in its carriers, which can be
// captured too. Returns the ones that do not fit.
export default function boardShips<U extends IFleetUnitsStats['unit'] & { name: string }>(
  fleet: Entry<U>[],
  captured: Entry<U>[]
) {
  const isFighter = ({ unit }: Entry<U>) => unit.subtype === 'STAR_FIGHTER'
  const aboard = mergeUnits(
    fleet,
    captured.filter((entry) => !isFighter(entry))
  )
  let berths = Math.max(0, getFleetStarFighterCapacity(aboard) - getAmountOfStarFighters(aboard))
  const fighters: Entry<U>[] = []
  const left: Entry<U>[] = []
  for (const { unit, amount } of captured.filter(isFighter)) {
    const fitting = Math.min(amount, berths)
    berths -= fitting
    fighters.push({ unit, amount: fitting })
    left.push({ unit, amount: amount - fitting })
  }
  return { aboard: mergeUnits(aboard, fighters), left: left.filter(({ amount }) => amount > 0) }
}
