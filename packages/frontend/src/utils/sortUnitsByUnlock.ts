import { UnitType } from 'game-api-microservice/src/types/Unit'

const getRequiredLevels = (unit: UnitType) =>
  unit.requirements.researches.reduce((total, { level }) => total + level, 0)

// First the available units and then the locked ones. In each group, first the unit that needs more
// research levels. Units with the same levels keep their order.
function sortUnitsByUnlock(
  units: UnitType[],
  isUnitAvailable: (unit: UnitType) => boolean
): UnitType[] {
  return [...units].sort(
    (a, b) =>
      Number(isUnitAvailable(b)) - Number(isUnitAvailable(a)) ||
      getRequiredLevels(b) - getRequiredLevels(a)
  )
}

export default sortUnitsByUnlock
