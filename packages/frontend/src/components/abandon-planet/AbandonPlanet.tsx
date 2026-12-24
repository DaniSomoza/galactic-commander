import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import CancelRoundedIcon from '@mui/icons-material/CancelRounded'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import AbandonPlanetDialog from './AbandonPlanetDialog'

type AbandonPlanetProps = {
  planet: PlanetType
}

// Button of the selected colony. What is lost is confirmed in a dialog.
function AbandonPlanet({ planet }: AbandonPlanetProps) {
  const { translate } = useTranslations()
  // The dialog keeps its planet, so it can explain an error after the colony is lost and the
  // principal planet is selected.
  const [planetToAbandon, setPlanetToAbandon] = useState<PlanetType>()

  const label = translate('ABANDON_PLANET_BUTTON', formatCoordinatesLabel(planet.coordinates))

  return (
    <>
      {/* the principal planet cannot be abandoned */}
      {!planet.isPrincipal && (
        <Tooltip title={label} arrow>
          <IconButton
            size="small"
            onClick={() => setPlanetToAbandon(planet)}
            aria-label={label}
            sx={{ fontSize: '18px', padding: 0.25 }}
          >
            <CancelRoundedIcon color="error" fontSize="inherit" />
          </IconButton>
        </Tooltip>
      )}

      {planetToAbandon && (
        <AbandonPlanetDialog
          planet={planetToAbandon}
          onClose={() => setPlanetToAbandon(undefined)}
        />
      )}
    </>
  )
}

export default AbandonPlanet
