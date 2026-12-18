import { IFleetUnitsStats } from '../../types/IFleet'

function getAmountOfStarFighters(units: IFleetUnitsStats[]): number {
  return units.reduce((starFighters, { unit, amount }) => {
    const isStarFighter = unit.subtype === 'STAR_FIGHTER'

    if (isStarFighter) {
      return amount + starFighters
    }

    return starFighters
  }, 0)
}

export default getAmountOfStarFighters
