import { IPlayer } from '../../types/IPlayer'
import computedBonus from '../bonus/computedBonus'

// every player has at least one fleet slot available
export const BASE_PLAYER_FLEETS = 1

function getMaxPlayerFleets(player: Pick<IPlayer, 'perks'>): number {
  return BASE_PLAYER_FLEETS + computedBonus(player.perks, 'MAX_FLEETS_ALLOWED_BONUS')
}

export default getMaxPlayerFleets
