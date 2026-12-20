import { IPlanet } from '../types/IPlanet'
import { IUnit } from '../types/IUnit'

type Inventory = { units: { unit: Pick<IUnit, 'name'>; amount: number }[] }
export default function isHeroAlreadyBuild(
  unit: Pick<IUnit, 'isHero' | 'name'>,
  playerUnits: Inventory[],
  fleets: Inventory[] = [],
  colonies: Pick<IPlanet, 'unitBuild'>[] = []
): boolean {
  if (!unit.isHero) {
    return false
  }
  return (
    [...playerUnits, ...fleets].some(({ units }) =>
      units.some((item) => item.amount > 0 && item.unit.name === unit.name)
    ) ||
    colonies.some((planet) =>
      Object.values(planet.unitBuild).some((queue) => queue.activeBuild?.unitName === unit.name)
    )
  )
}
