import { IFleetUnitsStats } from '../../types/IFleet'
import { IPlayer } from '../../types/IPlayer'
import computedBonus from '../bonus/computedBonus'
import getBaseFleetSpeed from './getBaseFleetSpeed'

// TODO: create an util
function getFleetSpeed(units: IFleetUnitsStats[], player: Pick<IPlayer, 'perks'>): number {
  const baseFleetSpeed = getBaseFleetSpeed(units)
  const fleetSpeedBonus = computedBonus(player.perks, 'FLEET_SPEED_BONUS')

  const fleetSpeed = baseFleetSpeed * (fleetSpeedBonus / 100)

  return fleetSpeed
}

export default getFleetSpeed
