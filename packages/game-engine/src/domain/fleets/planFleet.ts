import { IBonus } from '../types/IBonus'
import getAmountOfTroops from './getAmountOfTroops'
import getFleetResourceCapacity from './getFleetResourceCapacity'
import getFleetTroopsCapacity from './getFleetTroopsCapacity'
import isValidFleetUnits from './isValidFleetUnits'
import isValidExploreFleet from './isValidExploreFleet'
import { IFleetUnits } from '../types/IFleet'
import { StartFleetTaskData } from '../types/ITask'
import { IPlanetUnits } from '../types/IPlayerUnits'
import GameEngineError from '../errors/GameEngineError'

export default function planFleet(
  data: StartFleetTaskData,
  available: IPlanetUnits[],
  resources: number,
  perks: { bonus: IBonus }[]
) {
  // units present in the planet (enough amount), no defenses and at least one spaceship
  const fleetUnitAmounts = data.units.map(({ unit, amount }) => ({
    unitName: unit.name,
    amount
  }))

  if (!isValidFleetUnits(fleetUnitAmounts, available)) {
    throw new GameEngineError('INVALID_UNITS_IN_THE_PLANET')
  }

  // we use the units from the DB instead of the units provided in the task
  const fleetUnits: IFleetUnits[] = data.units.map(({ unit, amount }) => ({
    unit: available.find((planetUnit) => planetUnit.unit.name === unit.name)!.unit,
    amount
  }))

  // explore fleets: only a single exploration unit and no resources
  if (data.fleetType === 'EXPLORE_FLEET_TYPE') {
    if (!isValidExploreFleet(fleetUnits)) {
      throw new GameEngineError('INVALID_EXPLORE_FLEET_UNITS')
    }

    if (data.resources !== 0) {
      throw new GameEngineError('INVALID_EXPLORE_FLEET_RESOURCES')
    }
  }

  // check troops capacity
  const troopsCapacity = getFleetTroopsCapacity(fleetUnits)
  const amountOfTroops = getAmountOfTroops(fleetUnits)

  if (amountOfTroops > troopsCapacity) {
    throw new GameEngineError('INVALID_AMOUNT_OF_TROOPS')
  }

  // check resources
  if (!Number.isSafeInteger(data.resources) || data.resources < 0 || data.resources > resources) {
    throw new GameEngineError('INVALID_RESOURCES')
  }

  const fleetResourceCapacity = getFleetResourceCapacity(fleetUnits, perks)

  if (data.resources > fleetResourceCapacity) {
    throw new GameEngineError('INVALID_FLEET_RESOURCES_CAPACITY')
  }

  return fleetUnits
}
