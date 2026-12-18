import { IFleetUnitsStats } from '../../types/IFleet'

function getFleetStarFighterCapacity(units: IFleetUnitsStats[]): number {
  return units.reduce((starFighterCapacity, { unit, amount }) => {
    return unit.stats.starFighterCapacity * amount + starFighterCapacity
  }, 0)
}

export default getFleetStarFighterCapacity
