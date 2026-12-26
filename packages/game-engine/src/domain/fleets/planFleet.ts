import { IBonus } from '../types/IBonus'
import getTransportError from './getTransportError'
import getFleetResourceCapacity from './getFleetResourceCapacity'
import isValidFleetUnits from './isValidFleetUnits'
import isValidExploreFleet from './isValidExploreFleet'
import { IFleetUnits } from '../types/IFleet'
import { StartFleetTaskData } from '../types/ITask'
import { IUnit } from '../types/IUnit'
import mergeUnits from './mergeUnits'
import splitFleet from './splitFleet'
import isValidDeposit from './isValidDeposit'
import fitFleet from './fitFleet'
import GameEngineError from '../errors/GameEngineError'

type Entry<U> = { unit: U; amount: number }

// On foreign planets the only available resources are already aboard.
export default function planFleet<U extends IUnit>(
  order: StartFleetTaskData,
  surface: Entry<U>[],
  orbit: { units: Entry<U>[]; resources: number } | undefined,
  stock: number,
  perks: { bonus: IBonus }[],
  afterBattle: boolean
) {
  const aboard = orbit?.units ?? []
  const available = mergeUnits(aboard, surface)
  const balance = orbit?.resources ?? stock
  const data = afterBattle ? fitFleet(order, available, balance, perks) : order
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
  if (order.fleetType === 'EXPLORE_FLEET_TYPE') {
    if (!isValidExploreFleet(fleetUnits)) {
      throw new GameEngineError('INVALID_EXPLORE_FLEET_UNITS')
    }

    if (data.resources !== 0) {
      throw new GameEngineError('INVALID_EXPLORE_FLEET_RESOURCES')
    }
  }

  const transportError = getTransportError(fleetUnits, order.fleetType)
  if (transportError) {
    throw new GameEngineError(transportError)
  }

  // check resources
  if (!Number.isSafeInteger(data.resources) || data.resources < 0 || data.resources > balance) {
    throw new GameEngineError('INVALID_RESOURCES')
  }

  const remaining = splitFleet(aboard, surface, fleetUnits)
  const capacity = getFleetResourceCapacity(fleetUnits, perks)
  // A whole orbit takes all its cargo. It can exceed the limit after losing a bonus of cargo, and
  // then the excess stays on the planet.
  const resources = remaining.reuse ? Math.min(balance, capacity) : data.resources
  if (resources > capacity) {
    throw new GameEngineError('INVALID_FLEET_RESOURCES_CAPACITY')
  }
  if (order.fleetType === 'TRANSPORT_FLEET_TYPE' && !isValidDeposit(order.deposit, resources)) {
    throw new GameEngineError('INVALID_RESOURCES')
  }
  return { units: fleetUnits, remaining, resources }
}
