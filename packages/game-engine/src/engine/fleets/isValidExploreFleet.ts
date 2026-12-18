import { IFleetUnits } from '../../types/IFleet'

// explore fleets can only contain probes
function isValidExploreFleet(fleetUnits: Pick<IFleetUnits, 'unit' | 'amount'>[]): boolean {
  if (fleetUnits.length === 0) {
    return false
  }

  return fleetUnits.every(({ unit, amount }) => unit.subtype === 'PROBE' && amount > 0)
}

export default isValidExploreFleet
