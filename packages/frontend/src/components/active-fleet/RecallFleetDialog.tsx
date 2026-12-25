import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { FleetType } from 'game-api-microservice/src/types/Fleets'
import getRecallDuration from 'game-engine/src/domain/fleets/getRecallDuration'

import useCountdown from '../../hooks/useCountdown'
import { useFleet } from '../../store/FleetContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatTimer from '../../utils/formatTimer'

type RecallFleetDialogProps = {
  fleet: FleetType
  onClose: () => void
}

function RecallFleetDialog({ fleet, onClose }: RecallFleetDialogProps) {
  const { translate } = useTranslations()
  const { recallFleet } = useFleet()
  const secondsLeft = useCountdown(fleet.arriveAt)

  const [isRecalling, setIsRecalling] = useState(false)
  const [hasError, setHasError] = useState(false)

  const recalledAt = fleet.arriveAt - secondsLeft * 1_000
  const returnSeconds = Math.floor(getRecallDuration(fleet.startedAt, recalledAt) / 1_000)

  async function confirm() {
    setIsRecalling(true)
    setHasError(false)
    try {
      await recallFleet(fleet.taskId!)
      onClose()
    } catch {
      setHasError(true)
      setIsRecalling(false)
    }
  }

  return (
    <Dialog open onClose={isRecalling ? undefined : onClose} aria-labelledby="recall-fleet-title">
      <DialogTitle id="recall-fleet-title">
        {translate('RECALL_FLEET_TITLE', formatCoordinatesLabel(fleet.toPlanet.coordinates))}
      </DialogTitle>

      <DialogContent>
        <Stack spacing={1}>
          <Typography>
            {translate(
              'RECALL_FLEET_DURATION',
              formatCoordinatesLabel(fleet.fromPlanet.coordinates),
              formatTimer(returnSeconds)
            )}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {translate('RECALL_FLEET_DESCRIPTION')}
          </Typography>
          {fleet.isAutomatic && (
            <Typography variant="body2" color="textSecondary">
              {translate('RECALL_FLEET_AUTOMATIC')}
            </Typography>
          )}
          {hasError && <Alert severity="error">{translate('RECALL_FLEET_ERROR')}</Alert>}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={isRecalling}>
          {translate('RECALL_FLEET_KEEP')}
        </Button>
        <Button color="error" onClick={confirm} disabled={isRecalling || !secondsLeft}>
          {translate('RECALL_FLEET_CONFIRM')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default RecallFleetDialog
