import { IFleetUnitsStats } from '../types/IFleet'
import { IPlanet } from '../types/IPlanet'
import { IPlayer } from '../types/IPlayer'
import getFleetDistance from './getFleetDistance'
import getFleetSpeed from './getFleetSpeed'

function getFleetDuration(
  from: Pick<IPlanet, 'coordinates'>,
  to: Pick<IPlanet, 'coordinates'>,
  units: IFleetUnitsStats[],
  player: Pick<IPlayer, 'perks'>
): number | null {
  const distance = getFleetDistance(from, to)
  const fleetSpeed = getFleetSpeed(units, player)

  if (!Number.isFinite(fleetSpeed) || fleetSpeed <= 0) {
    return null
  }

  const duration = Math.trunc(distance / fleetSpeed)

  return Math.max(1, duration) * 1_000
}

export default getFleetDuration
