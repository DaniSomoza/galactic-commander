import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import CancelRoundedIcon from '@mui/icons-material/CancelRounded'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'

type AbandonPlanetButtonProps = {
  planet: PlanetType
  onClick: () => void
}

function AbandonPlanetButton({ planet, onClick }: AbandonPlanetButtonProps) {
  const { translate } = useTranslations()

  // the principal planet cannot be abandoned
  if (planet.isPrincipal) {
    return null
  }

  const label = translate('ABANDON_PLANET_BUTTON', formatCoordinatesLabel(planet.coordinates))

  return (
    <Tooltip title={label} arrow>
      <IconButton
        size="small"
        onClick={onClick}
        aria-label={label}
        sx={{ fontSize: '18px', padding: 0.25 }}
      >
        <CancelRoundedIcon color="error" fontSize="inherit" />
      </IconButton>
    </Tooltip>
  )
}

export default AbandonPlanetButton
