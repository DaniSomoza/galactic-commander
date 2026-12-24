import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import UndoRoundedIcon from '@mui/icons-material/UndoRounded'

import { FleetType } from 'game-api-microservice/src/types/Fleets'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import RecallFleetDialog from './RecallFleetDialog'

type RecallFleetProps = {
  fleet: FleetType
}

// Button of an outbound flight. The duration of the return is confirmed in a dialog.
function RecallFleet({ fleet }: RecallFleetProps) {
  const { translate } = useTranslations()
  const [isOpen, setIsOpen] = useState(false)

  const label = translate('RECALL_FLEET_BUTTON', formatCoordinatesLabel(fleet.toPlanet.coordinates))

  return (
    <>
      <Tooltip title={label} arrow>
        <IconButton size="small" onClick={() => setIsOpen(true)} aria-label={label} color="error">
          <UndoRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      {isOpen && <RecallFleetDialog fleet={fleet} onClose={() => setIsOpen(false)} />}
    </>
  )
}

export default RecallFleet
