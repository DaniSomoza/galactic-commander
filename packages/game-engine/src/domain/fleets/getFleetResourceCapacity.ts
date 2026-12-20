import computedBonus from '../bonus/computedBonus'
import { IBonus } from '../types/IBonus'
import { IFleetUnitsStats } from '../types/IFleet'

function getFleetResourceCapacity(
  units: IFleetUnitsStats[],
  perks: { bonus: IBonus }[] = []
): number {
  const cargo = units
    .filter(({ unit }) => unit.type === 'SPACESHIP')
    .reduce((resourceCapacity, { unit, amount }) => {
      return unit.stats.cargo * amount + resourceCapacity
    }, 0)
  return Math.floor((cargo * computedBonus(perks, 'FLEET_CARGO_BONUS')) / 100)
}

export default getFleetResourceCapacity
