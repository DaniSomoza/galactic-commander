type ConquestLandingSituation = {
  isPrincipal: boolean
  side: string
  ownerSide: string | null
  activeSides: string[]
  fleetSurvived: boolean
}

// Why a conquest fleet that lands does not start a countdown. Any survivors stay as a deployment.
// Troops and planet slots are only checked at the end: both can arrive in the meantime.
export default function getConquestDenial({
  isPrincipal,
  side,
  ownerSide,
  activeSides,
  fleetSurvived
}: ConquestLandingSituation) {
  if (!fleetSurvived) {
    return 'CONQUEST_FLEET_DESTROYED'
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
