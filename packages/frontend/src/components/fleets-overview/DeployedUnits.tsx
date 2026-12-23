import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'

import isMobileFighter from 'game-engine/src/domain/fleets/isMobileFighter'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatNumber from '../../utils/formatNumber'
import { Deployment } from '../../utils/getDeployments'
import Image from '../image/Image'
import FleetDetails, { FleetDetail } from '../active-fleet/FleetDetails'
import { AmountOfUnitsLabel } from '../active-fleet/FleetLabels'

type DeployedUnitsProps = {
  deployment: Deployment
  onMove: () => void
}

// Units of the player on a foreign planet: a fleet in orbit or units left on the surface.
// A card instead of an accordion: the move button cannot be nested in the expand button.
function DeployedUnits({ deployment, onMove }: DeployedUnitsProps) {
  const { translate } = useTranslations()
  const [isExpanded, setIsExpanded] = useState(false)
  const { planet, units, cargo } = deployment
  const isOrbit = cargo !== undefined
  const address = formatCoordinatesLabel(planet.coordinates)
  const planetName = planet.name || translate('FLEET_UNKNOWN')

  // Units on the surface need ships to leave, except fighters that fly on their own.
  const canMove = isOrbit || units.some(isMobileFighter)

  const details: FleetDetail[] = isOrbit
    ? [{ label: translate('NAV_BAR_RESOURCES'), value: formatNumber(cargo, true) }]
    : []

  return (
    <Paper data-testid="deployed-units">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr) auto auto',
          alignItems: 'center',
          gap: 2,
          padding: 1.5,
          paddingLeft: 2
        }}
      >
        <Image src={planet.imgUrl} alt={planetName} height="56px" width="56px" border />

        <Stack direction={'row'} sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Stack sx={{ minWidth: 110 }}>
            <Typography variant="body2">{planetName}</Typography>
            <Typography variant="caption" color="text.secondary">
              {address}
            </Typography>
          </Stack>
          <Chip size="small" variant="outlined" label={translate(isOrbit ? 'ORBIT' : 'SURFACE')} />
          <AmountOfUnitsLabel fleetUnits={units} />
        </Stack>

        <Tooltip title={canMove ? '' : translate('FLEET_MOVE_NEEDS_SHIPS')} arrow>
          <span>
            <Button
              size="small"
              variant="outlined"
              disabled={!canMove}
              aria-label={translate('FLEET_MOVE_FROM', address)}
              onClick={onMove}
            >
              {translate('FLEET_MOVE')}
            </Button>
          </span>
        </Tooltip>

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
        <Box sx={{ padding: 2 }}>
          <FleetDetails units={units} details={details} />
        </Box>
      </Collapse>
    </Paper>
  )
}

export default DeployedUnits
