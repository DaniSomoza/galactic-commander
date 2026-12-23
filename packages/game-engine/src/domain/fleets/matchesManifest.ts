import type { IFleet } from '../types/IFleet'
import type { FinishFleetTaskData } from '../types/ITask'

export default function matchesManifest(fleet: IFleet, expected: FinishFleetTaskData) {
  if (
    fleet.fleetType !== expected.fleetType ||
    fleet.isReturning !== expected.isReturning ||
    fleet.resources !== expected.resources ||
    fleet.deposit !== expected.deposit
  ) {
    return false
  }
  if (
    fleet.fleetType === 'TRANSPORT_FLEET_TYPE' &&
    !fleet.isReturning &&
    (fleet.deposit === undefined || fleet.deposit > fleet.resources)
  ) {
    return false
  }

  // The validated task has unique names. Check every expected unit against the fleet.
  const amounts = new Map(fleet.units.map(({ unit, amount }) => [unit.name, amount]))
  return (
    fleet.units.length === expected.units.length &&
    expected.units.every(({ unit, amount }) => amounts.get(unit.name) === amount)
  )
}
