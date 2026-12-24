import { useEffect } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { ConquestType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'
import useCountdown from '../../hooks/useCountdown'
import formatTimestamp from '../../utils/formatTimestamp'
import FleetCountdown from '../active-fleet/FleetCountdown'

type ConquestCountdownProps = {
  conquest: ConquestType
  onEnd: () => void
}

// Who is conquering a planet and the time left. It never says which units take part.
function ConquestCountdown({ conquest, onEnd }: ConquestCountdownProps) {
  const { translate } = useTranslations()
  const { conqueror, allianceName, endsAt } = conquest
  const countdown = useCountdown(endsAt)

  useEffect(() => {
    if (countdown === 0) {
      onEnd()
    }
  }, [countdown, onEnd])

  return (
    <Stack
      direction={'row'}
      data-testid="conquest-countdown"
      sx={{
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 0.5,
        padding: 0.5
      }}
    >
      <Typography variant="caption" color="error" sx={{ overflowWrap: 'anywhere' }}>
        {translate('CONQUEST_BY', allianceName ? `${conqueror} [${allianceName}]` : conqueror)}
      </Typography>
      <FleetCountdown
        countdown={countdown}
        tooltip={translate('CONQUEST_ENDS_AT', formatTimestamp(endsAt))}
      />
    </Stack>
  )
}

export default ConquestCountdown
