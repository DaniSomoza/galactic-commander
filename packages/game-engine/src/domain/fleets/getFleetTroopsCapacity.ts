import isTransportShip from './isTransportShip'
import { IFleetUnitsStats } from '../types/IFleet'

function getFleetTroopsCapacity(units: IFleetUnitsStats[]): number {
  return units.filter(isTransportShip).reduce((troopsCapacity, { unit, amount }) => {
    return unit.stats.troopsCapacity * amount + troopsCapacity
  }, 0)
}

export default getFleetTroopsCapacity
