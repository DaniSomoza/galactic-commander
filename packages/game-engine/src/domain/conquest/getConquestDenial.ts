import { ConquestSituation } from './getConquestInterruption'
import { sideHasUnits } from './presence'

// Why a conquest fleet that lands does not start a countdown. It stays as a deployment.
// The planet limit is only checked at the end: slots can become free in the meantime.
export default function getConquestDenial({
  isPrincipal,
  side,
  ownerSide,
  activeSides,
  fleetSurvived,
  presence
}: ConquestSituation & {
  isPrincipal: boolean
  activeSides: string[]
  fleetSurvived: boolean
}) {
  if (isPrincipal) {
    return 'PRINCIPAL_PLANET'
  }
  if (side === ownerSide) {
    return 'CONQUEST_FRIENDLY_PLANET'
  }
  if (activeSides.includes(side)) {
    return 'CONQUEST_ALREADY_ACTIVE'
  }
  if (!fleetSurvived || !sideHasUnits(presence, side, ['TROOP'])) {
    return 'CONQUEST_REQUIRES_TROOPS'
  }
  return null
}
