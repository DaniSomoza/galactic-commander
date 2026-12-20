import { IFleetUnitsStats } from '../types/IFleet'

function getAmountOfTroops(units: IFleetUnitsStats[]): number {
  return units.reduce((troops, { unit, amount }) => {
    if (unit.type === 'TROOP') {
      return amount + troops
    }

    return troops
  }, 0)
}

export default getAmountOfTroops
