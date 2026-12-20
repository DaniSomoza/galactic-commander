import { IFleetUnitsStats } from '../types/IFleet'

export default function isTransportShip({ unit }: IFleetUnitsStats) {
  return unit.type === 'SPACESHIP' && unit.subtype !== 'STAR_FIGHTER'
}
