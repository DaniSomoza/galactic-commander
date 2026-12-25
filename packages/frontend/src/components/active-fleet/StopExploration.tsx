import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import SyncDisabledRoundedIcon from '@mui/icons-material/SyncDisabledRounded'

import { FleetType } from 'game-api-microservice/src/types/Fleets'

import { useFleet } from '../../store/FleetContext'
import { useTranslations } from '../../store/TranslationContext'

type StopExplorationProps = {
  fleet: FleetType
  // This button disappears when the probe arrives, so the list of fleets shows the error.
  onError: (message: string) => void
}

// Turns off the automatic exploration. The flight continues, so it needs no confirmation.
function StopExploration({ fleet, onError }: StopExplorationProps) {
  const { translate } = useTranslations()
  const { stopExploration } = useFleet()
  const [isStopping, setIsStopping] = useState(false)

  async function stop() {
    setIsStopping(true)
    try {
      await stopExploration(fleet.taskId!)
    } catch {
      onError(translate('STOP_EXPLORATION_ERROR'))
    }
    setIsStopping(false)
  }

  const label = translate('STOP_EXPLORATION_BUTTON')

  return (
    <Tooltip title={label} arrow>
      <span>
        <IconButton size="small" onClick={stop} disabled={isStopping} aria-label={label}>
          <SyncDisabledRoundedIcon fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
  )
}

export default StopExploration
