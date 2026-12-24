import { ConquestSituation } from './getConquestInterruption'
import { sideHasUnits } from './presence'

// Why a conquest fleet that lands does not start a countdown. Any survivors stay as a deployment.
// The units of an ally are enough, even if a battle destroyed the fleet that gave the order.
// Troops and planet slots are only checked at the end: both can arrive in the meantime.
export default function getConquestDenial({
  isPrincipal,
  side,
  ownerSide,
  activeSides,
  presence
}: ConquestSituation & { isPrincipal: boolean; activeSides: string[] }) {
  if (!sideHasUnits(presence, side)) {
    return 'CONQUEST_NO_FORCES'
  }
  if (isPrincipal) {
    return 'PRINCIPAL_PLANET'
  }
  if (side === ownerSide) {
    return 'CONQUEST_FRIENDLY_PLANET'
  }
  if (activeSides.includes(side)) {
    return 'CONQUEST_ALREADY_ACTIVE'
  }
  return null
}
