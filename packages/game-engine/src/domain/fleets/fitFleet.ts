import { IBonus } from '../types/IBonus'
import { IUnit } from '../types/IUnit'
import { IFleetUnits } from '../types/IFleet'
import getFleetResourceCapacity from './getFleetResourceCapacity'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'

export default function fitFleet<U extends IUnit>(
  order: { units: IFleetUnits[]; resources: number },
  available: { unit: U; amount: number }[],
  stock: number,
  perks: { bonus: IBonus }[],
  mode: 'flight' | 'orbit' = 'flight'
) {
  // Keep the order's priority, but use the actual survivors and their current stats.
  const units: { unit: U; amount: number }[] = []
  for (const requested of order.units) {
    const survivor = available.find(
      ({ unit }) => unit.name === requested.unit.name && unit.type !== 'DEFENSE'
    )
    if (survivor) {
      units.push({ unit: survivor.unit, amount: Math.min(requested.amount, survivor.amount) })
    }
  }

  let seats = getFleetTroopsCapacity(units)
  for (const entry of units) {
    if (entry.unit.type === 'TROOP') {
      entry.amount = Math.min(entry.amount, seats)
      seats -= entry.amount
    }
  }

  fitFighters(order.units, units, mode)

  const resources = Math.min(
    order.resources,
    Math.floor(stock),
    getFleetResourceCapacity(units, perks)
  )
  const excess: { unit: U; amount: number }[] = []
  for (const { unit, amount } of available) {
    const kept = units.find((entry) => entry.unit.name === unit.name)?.amount ?? 0
    if (amount > kept) {
      excess.push({ unit, amount: amount - kept })
    }
  }
  return {
    resources,
    units: units.filter((entry) => entry.amount > 0),
    excess,
    dropped: stock - resources
  }
}

function fitFighters(original: IFleetUnits[], units: IFleetUnits[], mode: 'flight' | 'orbit') {
  // Reconstruct the original boarding order even for fighter groups wiped out in combat.
  // Slow fighters boarded first. Only those that flew independently can keep doing so.
  const fighters = original
    .filter(({ unit }) => unit.subtype === 'STAR_FIGHTER')
    .sort((a, b) => a.unit.stats.speed - b.unit.stats.speed)
  let originalBerths = getFleetStarFighterCapacity(original)
  let remainingBerths = getFleetStarFighterCapacity(units)
  for (const fighter of fighters) {
    const originallyAboard = Math.min(originalBerths, fighter.amount)
    originalBerths -= originallyAboard

    const survivors = units.find(({ unit }) => unit.name === fighter.unit.name)
    if (!survivors) {
      continue
    }
    const aboard = Math.min(survivors.amount, remainingBerths)
    remainingBerths -= aboard
    const independent = mode === 'flight' ? fighter.amount - originallyAboard : 0
    survivors.amount = Math.min(survivors.amount, aboard + independent)
  }
}
