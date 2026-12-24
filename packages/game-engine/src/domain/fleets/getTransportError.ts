import getAmountOfTroops from './getAmountOfTroops'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import getFighterTravel from './getFighterTravel'
import { FleetTypes, IFleetUnitsStats } from '../types/IFleet'

export default function getTransportError(units: IFleetUnitsStats[], fleetType: FleetTypes) {
  const { slowestSpeed } = getFighterTravel(units)
  if (slowestSpeed !== null && slowestSpeed <= 0) {
    return 'INVALID_AMOUNT_OF_STAR_FIGHTERS'
  }
  const troops = getAmountOfTroops(units)
  if (fleetType === 'COLONIZE_FLEET_TYPE' && troops < 1) {
    return 'COLONIZATION_REQUIRES_TROOPS'
  }
  if (fleetType === 'CONQUEST_FLEET_TYPE' && troops < 1) {
    return 'CONQUEST_REQUIRES_TROOPS'
  }
  if (troops > getFleetTroopsCapacity(units)) {
    return 'INVALID_AMOUNT_OF_TROOPS'
  }
  return null
}
