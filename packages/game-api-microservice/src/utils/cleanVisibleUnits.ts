import { IFleetDocument } from 'game-engine/infrastructure/mongodb/models/FleetModel'

import { FleetUnitsType } from '../types/Fleets'
import cleanUnitFields from './cleanUnitFields'

// Units another player can see: hidden units are only counted, without name, type or amount
// (as in exploration reports), unless the viewer can see everything (allies or detection).
function cleanVisibleUnits(
  units: IFleetDocument['units'],
  canSeeEverything: boolean
): { units: FleetUnitsType[]; invisibleUnits: number } {
  // a unit removed from the catalog is populated as null
  const presentUnits = units.filter(({ unit, amount }) => unit && amount > 0)
  const visibleUnits = presentUnits.filter(({ unit }) => canSeeEverything || !unit.isInvisible)

  return {
    units: visibleUnits.map(({ unit, amount }) => ({ amount, unit: cleanUnitFields(unit) })),
    invisibleUnits: presentUnits.length - visibleUnits.length
  }
}

export default cleanVisibleUnits
