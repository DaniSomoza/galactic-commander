import getAmountOfTroops from './getAmountOfTroops'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getFighterTravel from './getFighterTravel'
import { IFleetUnitsStats } from '../types/IFleet'

export default function getTransportError(units: IFleetUnitsStats[]) {
  const { slowestSpeed } = getFighterTravel(units)
  if (slowestSpeed !== null && slowestSpeed <= 0) {
    return 'INVALID_AMOUNT_OF_STAR_FIGHTERS'
  }
  if (getAmountOfTroops(units) > getFleetTroopsCapacity(units)) {
    return 'INVALID_AMOUNT_OF_TROOPS'
  }
  return null
}
