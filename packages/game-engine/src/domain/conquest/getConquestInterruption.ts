import { PlanetPresence, sideHasUnits } from './presence'

export type ConquestSituation = {
  side: string
  ownerSide: string | null
  presence: PlanetPresence[]
}

// Reasons that end a conquest at any moment of its countdown.
export default function getConquestInterruption({ side, ownerSide, presence }: ConquestSituation) {
  if (side === ownerSide) {
    return 'FRIENDLY_OWNER'
  }
  // The side counts as a whole: allied units keep the conquest of a player without units.
  if (!sideHasUnits(presence, side)) {
    return 'NO_FORCES'
  }
  return null
}
