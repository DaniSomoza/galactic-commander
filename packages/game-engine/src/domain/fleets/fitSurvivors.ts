import { IBonus } from '../types/IBonus'
import { StartFleetTaskData } from '../types/ITask'
import { IFleetUnits } from '../types/IFleet'
import getFleetResourceCapacity from './getFleetResourceCapacity'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'

// Preserve the number of autonomous fighters in each original speed group.
export default function fitSurvivors(
  order: StartFleetTaskData,
  available: IFleetUnits[],
  stock: number,
  perks: { bonus: IBonus }[]
) {
  const units = order.units.flatMap(({ unit, amount }) => {
    const found = available.find((u) => u.unit.name === unit.name)
    return found ? [{ unit: found.unit, amount: Math.min(amount, found.amount) }] : []
  })
  let seats = getFleetTroopsCapacity(units)
  let berths = getFleetStarFighterCapacity(units)
  let original = getFleetStarFighterCapacity(order.units)
  for (const entry of units) {
    if (entry.unit.type === 'TROOP') {
      entry.amount = Math.min(entry.amount, seats)
      seats -= entry.amount
    }
  }
  for (const fighter of order.units
    .filter((u) => u.unit.subtype === 'STAR_FIGHTER')
    .sort((a, b) => a.unit.stats.speed - b.unit.stats.speed)) {
    const embarked = Math.min(original, fighter.amount)
    original -= embarked
    const entry = units.find((u) => u.unit.name === fighter.unit.name)
    if (entry) {
      const carried = Math.min(entry.amount, berths)
      berths -= carried
      entry.amount = Math.min(entry.amount, carried + fighter.amount - embarked)
    }
  }
  const resources = Math.min(
    order.resources,
    Math.floor(stock),
    getFleetResourceCapacity(units, perks)
  )
  return { ...order, resources, units: units.filter((u) => u.amount > 0) }
}
