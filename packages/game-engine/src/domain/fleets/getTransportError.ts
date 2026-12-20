import getAmountOfTroops from './getAmountOfTroops'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getAmountOfStarFighters from './getAmountOfStarFighters'
import getFleetStarFighterCapacity from './getFleetStarFighterCapacity'
import { IFleetUnitsStats } from '../types/IFleet'

export default function getTransportError(units: IFleetUnitsStats[]) {
  if (getAmountOfStarFighters(units) > getFleetStarFighterCapacity(units)) {
    return 'INVALID_AMOUNT_OF_STAR_FIGHTERS'
  }
  if (getAmountOfTroops(units) > getFleetTroopsCapacity(units)) {
    return 'INVALID_AMOUNT_OF_TROOPS'
  }
  return null
}
