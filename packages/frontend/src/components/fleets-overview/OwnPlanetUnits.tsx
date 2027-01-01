import Box from '@mui/material/Box'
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

  const heading = (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" noWrap>
        {translate(planet.name || 'FLEET_UNKNOWN')}
      </Typography>
      <Typography variant="caption" color="textSecondary" component="p">
        {translate(
          planet.isPrincipal ? 'EXPLORATION_REPORT_PRINCIPAL_PLANET' : 'FLEETS_OVERVIEW_COLONY'
        )}
      </Typography>
    </Box>
  )

  if (units.length === 0) {
    return (
      <Paper
        data-testid="own-planet"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto repeat(2, minmax(0, 1fr))',
          alignItems: 'center',
          gap: 1.5,
          paddingX: 1.5,
          paddingY: 0.75
        }}
      >
        <FleetPlanetImage planet={planet} />
        {heading}
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'right' }}>
          {translate('FLEETS_OVERVIEW_PLANET_EMPTY')}
        </Typography>
      </Paper>
    )
  }

  return (
    <PlanetUnitsCard
      testId="own-planet"
      planet={planet}
      heading={heading}
      isInitiallyExpanded
      units={units}
      player={player}
      details={[]}
      footer={
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', padding: 1.5, paddingTop: 0 }}>
          <SendUnitsButton
            text={translate('SEND_FLEET_LABEL')}
            label={translate('FLEET_SEND_FROM', formatCoordinatesLabel(planet.coordinates))}
            canLeave={units.some(({ unit }) => unit.type === 'SPACESHIP')}
            onClick={onSend}
          />
        </Box>
      }
    />
  )
}

export default OwnPlanetUnits
