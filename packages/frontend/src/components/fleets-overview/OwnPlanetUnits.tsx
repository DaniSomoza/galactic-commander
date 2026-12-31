import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'

import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { PlayerType } from 'game-api-microservice/src/types/Player'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import FleetPlanetImage from '../active-fleet/FleetPlanetImage'
import PlanetUnitsCard from './PlanetUnitsCard'
import SendUnitsButton from './SendUnitsButton'

type OwnPlanetUnitsProps = {
  planet: PlanetType
  player: PlayerType
  onSend: () => void
}

// Units of the player on one of its own planets.
function OwnPlanetUnits({ planet, player, onSend }: OwnPlanetUnitsProps) {
  const { translate } = useTranslations()

  const garrison = player.units.find((units) =>
    isPlanetCoordinates(units.planet, planet.coordinates)
  )
  const units = garrison?.units.filter(({ amount }) => amount > 0) ?? []

  if (units.length === 0) {
    return (
      <Paper
        data-testid="own-planet"
        sx={{ display: 'flex', alignItems: 'center', gap: 1.5, paddingX: 1.5, paddingY: 0.75 }}
      >
        <FleetPlanetImage planet={planet} />
        <Typography variant="body2" color="textSecondary">
          {translate('FLEETS_OVERVIEW_PLANET_EMPTY')}
        </Typography>
      </Paper>
    )
  }

  return (
    <PlanetUnitsCard
      testId="own-planet"
      planet={planet}
      units={units}
      player={player}
      details={[]}
      action={
        <SendUnitsButton
          text={translate('SEND_FLEET_LABEL')}
          label={translate('FLEET_SEND_FROM', formatCoordinatesLabel(planet.coordinates))}
          canLeave={units.some(({ unit }) => unit.type === 'SPACESHIP')}
          onClick={onSend}
        />
      }
    />
  )
}

export default OwnPlanetUnits
