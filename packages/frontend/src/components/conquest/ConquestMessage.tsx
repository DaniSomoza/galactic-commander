import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { ConquestMessageDataType } from 'game-api-microservice/src/types/Message'

import { useTranslations } from '../../store/TranslationContext'
import conquestMessageTitle from '../../utils/conquestMessageTitle'
import formatTimestamp from '../../utils/formatTimestamp'

const STATUS = {
  STARTED: { text: 'CONQUEST_STARTED', severity: 'warning' },
  SUCCEEDED: { text: 'CONQUEST_SUCCEEDED', severity: 'info' },
  FAILED: { text: 'CONQUEST_FAILED', severity: 'info' }
} as const

type ConquestMessageProps = {
  conquest: ConquestMessageDataType
}

function ConquestMessage({ conquest }: ConquestMessageProps) {
  const { translate } = useTranslations()
  const { planet, conqueror, endsAt, status, reason } = conquest
  const { text, severity } = STATUS[status]

  return (
    <Stack data-testid="conquest-message" sx={{ gap: 2 }}>
      <Typography variant="h6" component="h2">
        {conquestMessageTitle(conquest, translate)}
      </Typography>
      <Alert severity={severity}>
        {translate(text, conqueror, translate(planet), formatTimestamp(endsAt))}
      </Alert>
      {/* only the conqueror receives the reason */}
      {reason && <Typography variant="body2">{translate(`CONQUEST_FAILURE_${reason}`)}</Typography>}
    </Stack>
  )
}

export default ConquestMessage
