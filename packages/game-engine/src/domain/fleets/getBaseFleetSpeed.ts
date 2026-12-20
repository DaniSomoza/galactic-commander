import isTransportShip from './isTransportShip'
import { IFleetUnitsStats } from '../types/IFleet'
import getAmountOfStarFighters from './getAmountOfStarFighters'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'

function getBaseFleetSpeed(units: IFleetUnitsStats[]): number {
  const starFighterCapacity = getFleetStarFighterCapacity(units)
  const amountOfStarFighters = getAmountOfStarFighters(units)

  if (amountOfStarFighters > starFighterCapacity) {
    return 0
  }
  const ships = units.filter(isTransportShip)
  return ships.length ? Math.min(...ships.map(({ unit }) => unit.stats.speed)) : 0
}

export default getBaseFleetSpeed
