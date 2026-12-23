import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AlarmIcon from '@mui/icons-material/Alarm'

import { useTranslations } from '../../store/TranslationContext'
import formatTimer from '../../utils/formatTimer'
import formatTimestamp from '../../utils/formatTimestamp'

type FleetCountdownProps = {
  countdown: number
  arriveAt: number
}

function FleetCountdown({ countdown, arriveAt }: FleetCountdownProps) {
  const { translate } = useTranslations()

  return (
    <Tooltip title={translate('FLEET_ARRIVAL_TOOLTIP', formatTimestamp(arriveAt))} arrow>
      <Paper variant="outlined">
        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            gap: 0.5,
            padding: 0.5,
            paddingRight: 1
          }}
        >
          <AlarmIcon fontSize="small" />
          <Typography
            variant="body1"
            sx={{
              fontSize: 12,
              textAlign: 'center',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {formatTimer(countdown)}
          </Typography>
        </Stack>
      </Paper>
    </Tooltip>
  )
}

export default FleetCountdown
