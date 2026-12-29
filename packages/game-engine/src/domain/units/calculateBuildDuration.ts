import computedBonus, { percentageBonusType } from '../bonus/computedBonus'
import { IBonus } from '../types/IBonus'
import { IUnit, UnitTypes } from '../types/IUnit'

const buildBonusByType: Record<UnitTypes, keyof typeof percentageBonusType> = {
  TROOP: 'TROOPS_TRAINING_BONUS',
  SPACESHIP: 'FLEET_BUILDING_BONUS',
  DEFENSE: 'DEFENSES_BUILDING_BONUS'
}

// Milliseconds to build all the units, with the bonus of their type.
function calculateBuildDuration(
  unit: Pick<IUnit, 'type' | 'buildBaseTime'>,
  amount: number,
  perks: { bonus: IBonus }[]
): number {
  const buildUnitsBonus = computedBonus(perks, buildBonusByType[unit.type])

  return amount * unit.buildBaseTime * (100 / buildUnitsBonus)
}

export default calculateBuildDuration
