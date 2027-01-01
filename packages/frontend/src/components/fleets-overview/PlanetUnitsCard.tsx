import { useState } from 'react'
import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'

import { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { PlayerType } from 'game-api-microservice/src/types/Player'

import { useTranslations } from '../../store/TranslationContext'
import FleetPlanetImage from '../active-fleet/FleetPlanetImage'
import FleetDetails, { FleetDetail } from '../active-fleet/FleetDetails'
import { AmountOfUnitsLabel, FleetTypeLabel } from '../active-fleet/FleetLabels'

type PlanetUnitsCardProps = {
  planet: PlanetType
  // in place of the location, on the planets of the player: the units are always on the surface
  heading?: ReactNode
  isOrbit?: boolean
  units: FleetUnitsType[]
  // the owner, to mark the captured ships
  player?: PlayerType
  invisibleUnits?: number
  details: FleetDetail[]
  // units of other players: allied (success) or hostile (error), with the owner in a tooltip
  color?: 'success' | 'error'
  tooltip?: string
  action?: ReactNode
  // always visible, below the units
  footer?: ReactNode
  isInitiallyExpanded?: boolean
  testId: string
}

// Units stationed on a planet (in orbit or on the surface): the planet, the location, the units
// and an optional action. A card instead of an accordion: an action button cannot be nested in
// the expand button.
function PlanetUnitsCard({
  planet,
  heading,
  isOrbit,
  units,
  player,
  invisibleUnits,
  details,
  color,
  tooltip,
  action,
  footer,
  isInitiallyExpanded = false,
  testId
}: PlanetUnitsCardProps) {
  const { translate } = useTranslations()
  const [isExpanded, setIsExpanded] = useState(isInitiallyExpanded)
  const planetName = translate(planet.name || 'FLEET_UNKNOWN')

  return (
    <Paper data-testid={testId}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `auto minmax(0, 1fr) auto ${action ? 'auto ' : ''}auto`,
          alignItems: 'center',
          gap: 1.5,
          paddingX: 1.5,
          paddingY: 0.75
        }}
      >
        <FleetPlanetImage planet={planet} />

        {heading ?? (
          <Box sx={{ display: 'flex' }}>
            <FleetTypeLabel
              fleetType={isOrbit ? 'ORBIT' : 'SURFACE'}
              color={color}
              tooltip={tooltip}
            />
          </Box>
        )}

        <AmountOfUnitsLabel fleetUnits={units} invisibleUnits={invisibleUnits} />

        {action}

        <IconButton
          size="small"
          aria-expanded={isExpanded}
          aria-label={translate('FLEET_SHOW_UNITS', planetName)}
          onClick={() => setIsExpanded((isExpanded) => !isExpanded)}
        >
          <ExpandMoreIcon
            sx={{
              transform: isExpanded ? 'rotate(180deg)' : 'none',
              transition: 'transform 150ms'
            }}
          />
        </IconButton>
      </Box>

      <Collapse in={isExpanded} unmountOnExit>
        <Divider />
        <Box sx={{ padding: 1.5, paddingTop: 1 }}>
          <FleetDetails
            units={units}
            player={player}
            invisibleUnits={invisibleUnits}
            details={details}
          />
        </Box>
      </Collapse>

      {footer}
    </Paper>
  )
}

export default PlanetUnitsCard
