import isMobileFighter from 'game-engine/src/domain/fleets/isMobileFighter'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatNumber from '../../utils/formatNumber'
import { Deployment } from '../../utils/getDeployments'
import { FleetDetail } from '../active-fleet/FleetDetails'
import PlanetUnitsCard from './PlanetUnitsCard'
import SendUnitsButton from './SendUnitsButton'

type DeployedUnitsProps = {
  deployment: Deployment
  onMove: () => void
}

// Units of the player on a foreign planet: a fleet in orbit or units left on the surface.
function DeployedUnits({ deployment, onMove }: DeployedUnitsProps) {
  const { translate } = useTranslations()
  const { player } = usePlayer()
  const { planet, units, cargo } = deployment
  const isOrbit = cargo !== undefined
  const address = formatCoordinatesLabel(planet.coordinates)

  // Units on the surface need ships to leave, except fighters that fly on their own.
  const canMove = isOrbit || units.some(isMobileFighter)

  const details: FleetDetail[] = isOrbit
    ? [{ label: translate('NAV_BAR_RESOURCES'), value: formatNumber(cargo, true) }]
    : []

  return (
    <PlanetUnitsCard
      testId="deployed-units"
      planet={planet}
      isOrbit={isOrbit}
      units={units}
      player={player}
      details={details}
      action={
        <SendUnitsButton
          text={translate('FLEET_MOVE')}
          label={translate('FLEET_MOVE_FROM', address)}
          canLeave={canMove}
          onClick={onMove}
        />
      }
    />
  )
}

export default DeployedUnits
