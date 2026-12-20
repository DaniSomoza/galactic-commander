import { IFleetUnitsStats } from '../types/IFleet'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'
import getAmountOfStarFighters from './getAmountOfStarFighters'

export default function getFighterTravel(units: IFleetUnitsStats[]) {
  const capacity = getFleetStarFighterCapacity(units)
  const total = getAmountOfStarFighters(units)
  const carried = Math.min(total, capacity)
  const flying = total - carried
  // Allocate by group so large fleets never need one entry per fighter.
  const groups = units
    .filter(({ unit }) => unit.subtype === 'STAR_FIGHTER')
    .sort((a, b) => a.unit.stats.speed - b.unit.stats.speed)
  let remaining = carried
  for (const { unit, amount } of groups) {
    if (amount > remaining) {
      return { capacity, carried, flying, slowestSpeed: unit.stats.speed }
    }
    remaining -= amount
  }
  return { capacity, carried, flying, slowestSpeed: null }
}
