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

// Button of a colony. What is lost is confirmed in a dialog.
function AbandonPlanet({ planet }: AbandonPlanetProps) {
  const { translate } = useTranslations()
  const [isOpen, setIsOpen] = useState(false)

  const label = translate('ABANDON_PLANET_BUTTON', formatCoordinatesLabel(planet.coordinates))

  return (
    <>
      <Tooltip title={label} arrow>
        <IconButton
          size="small"
          onClick={() => setIsOpen(true)}
          aria-label={label}
          sx={{ fontSize: '18px', padding: 0.25 }}
        >
          <CancelRoundedIcon color="error" fontSize="inherit" />
        </IconButton>
      </Tooltip>

      {isOpen && <AbandonPlanetDialog planet={planet} onClose={() => setIsOpen(false)} />}
    </>
  )
}

export default AbandonPlanet
