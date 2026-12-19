import { IPlayer } from '../../types/IPlayer'
import getMaxPlayerFleets from './getMaxPlayerFleets'

// returning fleets also occupy a fleet slot
function hasFleetSlotsAvailable(player: Pick<IPlayer, 'perks'>, activeFleets: number): boolean {
  return activeFleets < getMaxPlayerFleets(player)
}

export default hasFleetSlotsAvailable
