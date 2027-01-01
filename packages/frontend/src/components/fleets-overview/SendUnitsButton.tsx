import Button from '@mui/material/Button'
import Tooltip from '@mui/material/Tooltip'

import { useTranslations } from '../../store/TranslationContext'

type SendUnitsButtonProps = {
  text: string
  // the accessible name, with the planet
  label: string
  canLeave: boolean
  onClick: () => void
}

// Opens the dialog to send the units of a planet. It is disabled if they have no ships to leave.
function SendUnitsButton({ text, label, canLeave, onClick }: SendUnitsButtonProps) {
  const { translate } = useTranslations()

  return (
    <Tooltip title={canLeave ? '' : translate('FLEET_MOVE_NEEDS_SHIPS')} arrow>
      <span>
        <Button
          size="small"
          variant="outlined"
          sx={{ fontSize: 11, lineHeight: 1.5, paddingX: 1, paddingY: 0.25, minWidth: 0 }}
          disabled={!canLeave}
          aria-label={label}
          onClick={onClick}
        >
          {text}
        </Button>
      </span>
    </Tooltip>
  )
}

export default SendUnitsButton
