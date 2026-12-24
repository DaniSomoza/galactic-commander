import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import SyncDisabledRoundedIcon from '@mui/icons-material/SyncDisabledRounded'

import { FleetType } from 'game-api-microservice/src/types/Fleets'

import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import { useFleet } from '../../store/FleetContext'
import { useTranslations } from '../../store/TranslationContext'
import ResultSnackbar from '../result-snackbar/ResultSnackbar'

type StopExplorationProps = {
  fleet: FleetType
}

// Turns off the automatic exploration. The flight continues, so it needs no confirmation.
function StopExploration({ fleet }: StopExplorationProps) {
  const { translate } = useTranslations()
  const { stopExploration } = useFleet()
  const [isStopping, setIsStopping] = useState(false)
  const [error, setError] = useState<ExplorePlanetResult>()

  async function stop() {
    setIsStopping(true)
    try {
      await stopExploration(fleet.taskId!)
    } catch {
      setError({ severity: 'error', message: translate('STOP_EXPLORATION_ERROR') })
    }
    setIsStopping(false)
  }

  const label = translate('STOP_EXPLORATION_BUTTON')

  return (
    <>
      <Tooltip title={label} arrow>
        <span>
          <IconButton size="small" onClick={stop} disabled={isStopping} aria-label={label}>
            <SyncDisabledRoundedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <ResultSnackbar result={error} onClose={() => setError(undefined)} />
    </>
  )
}

export default StopExploration
