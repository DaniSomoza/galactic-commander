import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { getTaskResponseType } from 'game-api-microservice/src/types/Task'
import calculateCancelRefund from 'game-engine/src/domain/resources/calculateCancelRefund'

import { getTask } from '../../endpoints/game/taskEndpoints'
import useCountdown from '../../hooks/useCountdown'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'

type CancelWorkDialogProps = {
  name: string
  taskId: string
  executeTaskAt: number
  onCancel: (taskId: string) => Promise<void>
  onClose: () => void
}

type Work = { resourceCost: number; duration: number }

function getWork({ data }: getTaskResponseType['task']): Work | undefined {
  if ('researchDuration' in data) {
    return { resourceCost: data.researchResourceCost, duration: data.researchDuration }
  }
  if ('build' in data && 'duration' in data.build) {
    return { resourceCost: data.build.resourceCost, duration: data.build.duration }
  }
}

function CancelWorkDialog({
  name,
  taskId,
  executeTaskAt,
  onCancel,
  onClose
}: CancelWorkDialogProps) {
  const { translate } = useTranslations()
  const secondsLeft = useCountdown(executeTaskAt)

  const [work, setWork] = useState<Work>()
  const [isCancelling, setIsCancelling] = useState(false)
  const [error, setError] = useState<string>()

  // the finish task has the cost and the duration calculated when the work started
  useEffect(() => {
    let isOpen = true
    getTask(taskId)
      .then(({ data }) => isOpen && setWork(getWork(data.task)))
      .catch(() => isOpen && setError('CANCEL_WORK_LOAD_ERROR'))
    return () => {
      isOpen = false
    }
  }, [taskId])

  async function confirm() {
    setIsCancelling(true)
    setError(undefined)
    try {
      await onCancel(taskId)
      onClose()
    } catch {
      setError('CANCEL_WORK_ERROR')
      setIsCancelling(false)
    }
  }

  return (
    <Dialog open onClose={isCancelling ? undefined : onClose} aria-labelledby="cancel-work-title">
      <DialogTitle id="cancel-work-title">{translate('CANCEL_WORK_TITLE', name)}</DialogTitle>

      <DialogContent>
        <Stack spacing={1}>
          {work && (
            <Typography>
              {translate(
                'CANCEL_WORK_REFUND',
                formatNumber(
                  calculateCancelRefund({ ...work, remainingTime: secondsLeft * 1_000 }),
                  true
                ),
                formatNumber(work.resourceCost, true)
              )}
            </Typography>
          )}
          <Typography variant="body2" color="textSecondary">
            {translate('CANCEL_WORK_DESCRIPTION')}
          </Typography>
          {error && <Alert severity="error">{translate(error)}</Alert>}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={isCancelling}>
          {translate('CANCEL_WORK_KEEP')}
        </Button>
        <Button color="error" onClick={confirm} disabled={!work || isCancelling || !secondsLeft}>
          {translate('CANCEL_WORK_CONFIRM')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default CancelWorkDialog
