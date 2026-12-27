import Tooltip from '@mui/material/Tooltip'
import FlagIcon from '@mui/icons-material/Flag'

import { isCapturedName } from 'game-engine/src/domain/units/capturedUnits'

import { useTranslations } from '../../store/TranslationContext'

type CapturedIconProps = {
  unitName: string
  fontSize?: number
}

// The mark of the captured ships. Nothing for the other units.
function CapturedIcon({ unitName, fontSize = 20 }: CapturedIconProps) {
  const { translate } = useTranslations()

  if (!isCapturedName(unitName)) {
    return null
  }

  return (
    <Tooltip title={translate('SHIP_CAPTURED_TOOLTIP')} arrow>
      <FlagIcon color="warning" sx={{ fontSize, verticalAlign: 'middle' }} />
    </Tooltip>
  )
}

export default CapturedIcon
