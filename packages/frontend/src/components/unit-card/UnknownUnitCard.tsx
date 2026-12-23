import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'

import { useTranslations } from '../../store/TranslationContext'

// A unit the player cannot detect: no name, type or amount.
function UnknownUnitCard() {
  const { translate } = useTranslations()

  return (
    <Tooltip title={translate('EXPLORATION_REPORT_UNKNOWN_UNIT_TOOLTIP')} arrow>
      <Paper variant="outlined" data-testid="unknown-unit-card">
        <Stack
          sx={{
            height: 120,
            width: 120,
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1
          }}
        >
          <VisibilityOffIcon color="disabled" fontSize="large" />
          <Typography
            variant="body2"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {translate('EXPLORATION_REPORT_UNKNOWN_UNIT')}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              fontSize: 12,
              fontWeight: 500
            }}
          >
            ?
          </Typography>
        </Stack>
      </Paper>
    </Tooltip>
  )
}

export default UnknownUnitCard
