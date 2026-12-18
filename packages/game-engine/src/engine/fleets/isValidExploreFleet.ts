import { IUnit } from '../../types/IUnit'

// explore fleets can only contain a single exploration unit (probe)
export const EXPLORE_FLEET_UNITS_AMOUNT = 1

type ExploreFleetUnits = {
  unit: Pick<IUnit, 'subtype'>
  amount: number
}[]

function isValidExploreFleet(fleetUnits: ExploreFleetUnits): boolean {
  if (fleetUnits.length !== 1) {
    return false
  }

  const [{ unit, amount }] = fleetUnits

  return unit.subtype === 'PROBE' && amount === EXPLORE_FLEET_UNITS_AMOUNT
}

export default isValidExploreFleet
