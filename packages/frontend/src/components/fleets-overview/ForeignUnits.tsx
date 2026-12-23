import { ForeignUnitsType } from 'game-api-microservice/src/types/Fleets'

import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import { FleetDetail } from '../active-fleet/FleetDetails'
import PlanetUnitsCard from './PlanetUnitsCard'

type ForeignUnitsProps = {
  foreignUnits: ForeignUnitsType
}

// Units of another player in orbit or on the surface of a planet of the player (or where it has
// units). The API already removes what the player cannot see (cargo of non-allies, hidden units).
function ForeignUnits({ foreignUnits }: ForeignUnitsProps) {
  const { translate } = useTranslations()
  const { username, allianceName, isAllied, resources } = foreignUnits

  const owner = allianceName ? `${username} [${allianceName}]` : username
  // allies in green, every other player in red
  const relationColor = isAllied ? 'success' : 'error'

  const details: FleetDetail[] = [
    { label: translate('FLEET_OWNER'), value: owner, color: relationColor }
  ]
  if (resources !== undefined) {
    details.push({ label: translate('NAV_BAR_RESOURCES'), value: formatNumber(resources, true) })
  }

  return (
    <PlanetUnitsCard
      testId="foreign-units"
      planet={foreignUnits.planet}
      isOrbit={foreignUnits.isOrbit}
      units={foreignUnits.units}
      invisibleUnits={foreignUnits.invisibleUnits}
      details={details}
      color={relationColor}
      tooltip={`${translate(isAllied ? 'FLEET_ALLIED' : 'FLEET_HOSTILE')} · ${owner}`}
    />
  )
}

export default ForeignUnits
