import isTransportShip from './isTransportShip'
import { IFleetUnitsStats } from '../types/IFleet'
import getFighterTravel from './getFighterTravel'

function getBaseFleetSpeed(units: IFleetUnitsStats[]): number {
  const { slowestSpeed } = getFighterTravel(units)
  const speeds = units.filter(isTransportShip).map(({ unit }) => unit.stats.speed)
  if (slowestSpeed !== null) {
    speeds.push(slowestSpeed)
  }
  return speeds.length ? Math.min(...speeds) : 0
}

export default getBaseFleetSpeed
