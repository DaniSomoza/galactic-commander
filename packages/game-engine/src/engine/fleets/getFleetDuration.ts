import { IFleetUnitsStats } from '../../types/IFleet'
import { IPlanet } from '../../types/IPlanet'
import { IPlayer } from '../../types/IPlayer'
import getFleetDistance from './getFleetDistance'
import getFleetSpeed from './getFleetSpeed'

function getFleetDuration(
  from: Pick<IPlanet, 'coordinates'>,
  to: Pick<IPlanet, 'coordinates'>,
  units: IFleetUnitsStats[],
  player: Pick<IPlayer, 'perks'>
): number {
  const distance = getFleetDistance(from, to)
  const fleetSpeed = getFleetSpeed(units, player)

  const duration = Math.trunc(distance / fleetSpeed)

  return duration * 1_000
}

export default getFleetDuration
