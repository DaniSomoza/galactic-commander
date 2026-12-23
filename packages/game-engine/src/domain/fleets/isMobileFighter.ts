import { IFleetUnitsStats } from '../types/IFleet'

export default function isMobileFighter({ unit, amount }: IFleetUnitsStats) {
  return amount > 0 && unit.subtype === 'STAR_FIGHTER' && unit.stats.speed > 0
}
