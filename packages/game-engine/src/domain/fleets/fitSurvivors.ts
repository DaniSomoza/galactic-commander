import { IBonus } from '../types/IBonus'
import { IUnit } from '../types/IUnit'
import { IFleetUnits } from '../types/IFleet'
import getFleetResourceCapacity from './getFleetResourceCapacity'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'

export default function fitSurvivors<U extends IUnit>(
  order: { units: IFleetUnits[]; resources: number },
  available: { unit: U; amount: number }[],
  stock: number,
  perks: { bonus: IBonus }[],
  mode: 'flight' | 'orbit' | 'land' = 'flight'
) {
  if (mode === 'land') {
    return { units: [], resources: 0, excess: available, dropped: stock }
  }
  const units = order.units.flatMap(({ unit, amount }) => {
    const found = available.find((u) => u.unit.name === unit.name && u.unit.type !== 'DEFENSE')
    return found ? [{ unit: found.unit, amount: Math.min(amount, found.amount) }] : []
  })
  let seats = getFleetTroopsCapacity(units)
  let berths = getFleetStarFighterCapacity(units)
  // Only originally autonomous fighters can return without a berth.
  let originalBerths = getFleetStarFighterCapacity(order.units)
  for (const entry of units) {
    if (entry.unit.type === 'TROOP') {
      entry.amount = Math.min(entry.amount, seats)
      seats -= entry.amount
    }
  }
  for (const fighter of order.units
    .filter((u) => u.unit.subtype === 'STAR_FIGHTER')
    .sort((a, b) => a.unit.stats.speed - b.unit.stats.speed)) {
    const embarked = Math.min(originalBerths, fighter.amount)
    originalBerths -= embarked
    const autonomous = mode === 'flight' ? fighter.amount - embarked : 0
    const entry = units.find((u) => u.unit.name === fighter.unit.name)
    if (entry) {
      const carried = Math.min(entry.amount, berths)
      berths -= carried
      entry.amount = Math.min(entry.amount, carried + autonomous)
    }
  }
  const resources = Math.min(
    order.resources,
    Math.floor(stock),
    getFleetResourceCapacity(units, perks)
  )
  const excess = available
    .map(({ unit, amount }) => ({
      unit,
      amount: amount - (units.find((u) => u.unit.name === unit.name)?.amount ?? 0)
    }))
    .filter((u) => u.amount > 0)
  return { resources, units: units.filter((u) => u.amount > 0), excess, dropped: stock - resources }
}
