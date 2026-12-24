import getConquestInterruption, { ConquestSituation } from './getConquestInterruption'
import { othersHaveUnits, sideHasUnits } from './presence'

// Decides an expired conquest after its final battle. Controlling the surface takes troops:
// enemy ships in orbit do not prevent it, but the troops and defenses of any other side do.
export default function getConquestFailure(
  situation: ConquestSituation & { hasPlanetSlot: boolean }
) {
  const interruption = getConquestInterruption(situation)
  if (interruption) {
    return interruption
  }
  const { side, presence, hasPlanetSlot } = situation
  if (!sideHasUnits(presence, side, ['TROOP'])) {
    return 'NO_TROOPS'
  }
  if (othersHaveUnits(presence, side, ['TROOP', 'DEFENSE'])) {
    return 'DEFENDED'
  }
  return hasPlanetSlot ? null : 'NO_PLANET_SLOTS'
}

export type ConquestFailure = NonNullable<ReturnType<typeof getConquestFailure>>
