import { IFleetUnitsStats } from '../types/IFleet'

// All current fighters require a berth, even those with a positive combat speed.
export default function isTransportShip({ unit }: IFleetUnitsStats) {
  return unit.type === 'SPACESHIP' && unit.subtype !== 'STAR_FIGHTER'
}
