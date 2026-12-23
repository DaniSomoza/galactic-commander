import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'

import { useTranslations } from '../../store/TranslationContext'
import fitFontSize from '../../utils/fitFontSize'

type UnknownUnitCardProps = {
  height?: number
  width?: number
}

const DEFAULT_SIZE = 120

// A unit the player cannot detect: same layout as UnitCard, without name, type or amount.
function UnknownUnitCard({ height = DEFAULT_SIZE, width = DEFAULT_SIZE }: UnknownUnitCardProps) {
  const { translate } = useTranslations()
  const name = translate('EXPLORATION_REPORT_UNKNOWN_UNIT')

  return (
    <Tooltip title={translate('EXPLORATION_REPORT_UNKNOWN_UNIT_TOOLTIP')} arrow>
      <Box sx={{ position: 'relative' }} data-testid="unknown-unit-card">
        <Paper variant="outlined">
          {/* image: the unit is hidden */}
          <Stack
            role="img"
            aria-label={name}
            sx={{
              height,
              width,
              justifyContent: 'center',
              alignItems: 'center',
              borderRadius: '4px',
              backgroundColor: 'action.hover'
            }}
          >
            <VisibilityOffIcon color="disabled" sx={{ fontSize: 32 }} />
          </Stack>

          {/* Unit name */}
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: 1,
              maxWidth: width
            }}
          >
            <Paper variant="outlined">
              <Typography
                variant="body1"
                sx={{
                  fontSize: fitFontSize(name, width - 30),
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  padding: 0.4,
                  paddingLeft: 0.6,
                  paddingRight: 0.8
                }}
              >
                {name}
              </Typography>
            </Paper>
          </Box>

          {/* Amount of units (unknown, as its type: no type icon) */}
          <Box
            sx={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              padding: 0.75
            }}
          >
            <Paper variant="outlined">
              <Typography sx={{ fontSize: 11, padding: 0.25, paddingLeft: 0.6, paddingRight: 0.6 }}>
                ???
              </Typography>
            </Paper>
          </Box>
        </Paper>
      </Box>
    </Tooltip>
  )
}

export default UnknownUnitCard
