import { IFleetUnitsStats } from '../types/IFleet'
import { IPlanet } from '../types/IPlanet'
import { IPlayer } from '../types/IPlayer'
import isPlanetCoordinates from '../planets/isPlanetCoordinates'
import getFleetDistance from './getFleetDistance'
import getFleetSpeed from './getFleetSpeed'

function getFleetDuration(
  from: Pick<IPlanet, 'coordinates'>,
  to: Pick<IPlanet, 'coordinates'>,
  units: IFleetUnitsStats[],
  player: Pick<IPlayer, 'perks'>
): number | null {
  const fleetSpeed = getFleetSpeed(units, player)

  if (!Number.isFinite(fleetSpeed) || fleetSpeed <= 0) {
    return null
  }

  if (isPlanetCoordinates(from, to.coordinates)) {
    return 1000
  }
  const distance = getFleetDistance(from, to)
  const duration = Math.trunc(distance / fleetSpeed)

  return Math.max(1, duration) * 1_000
}

export default getFleetDuration
