import {
  independentFighters,
  independentTroops
} from '../../assets/units/independent/independentUnits'
import getRandomNumber from '../shared/getRandomNumber'
import { IUnit } from '../types/IUnit'

// Poorer planets have no garrison.
export const MIN_GARRISON_QUALITY = 50
// Richer planets have the garrison of this quality.
const MAX_GARRISON_QUALITY = 100

export const GARRISON_TROOPS = { min: 30, max: 200 }
export const GARRISON_FIGHTERS = { min: 30, max: 50 }

export type GarrisonUnits = { unitName: string; amount: number }[]

// Neutral units of a new planet. The maximum grows with the resource quality and the amount is
// random up to it, so a rich planet probably has more units than a poor one, but not always.
function generateGarrison(resourceQuality: number): GarrisonUnits {
  if (resourceQuality < MIN_GARRISON_QUALITY) {
    return []
  }
  return [
    ...splitUnits(independentTroops, getAmount(GARRISON_TROOPS, resourceQuality)),
    ...splitUnits(independentFighters, getAmount(GARRISON_FIGHTERS, resourceQuality))
  ]
}

export default generateGarrison

function getAmount({ min, max }: { min: number; max: number }, resourceQuality: number) {
  const quality = Math.min(resourceQuality, MAX_GARRISON_QUALITY)
  const richness = (quality - MIN_GARRISON_QUALITY) / (MAX_GARRISON_QUALITY - MIN_GARRISON_QUALITY)
  return getRandomNumber(min, Math.round(min + (max - min) * richness))
}

// Each type takes a random part of what is left, and the last one takes the rest.
function splitUnits(units: IUnit[], total: number): GarrisonUnits {
  let left = total
  return units
    .map(({ name }, index) => {
      const amount = index === units.length - 1 ? left : getRandomNumber(0, left)
      left -= amount
      return { unitName: name, amount }
    })
    .filter(({ amount }) => amount > 0)
}
