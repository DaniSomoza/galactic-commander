import Tooltip from '@mui/material/Tooltip'
import FlagIcon from '@mui/icons-material/Flag'

import { useTranslations } from '../../store/TranslationContext'

function CapturedIcon({ fontSize = 20 }: { fontSize?: number }) {
  const { translate } = useTranslations()

  return (
    <Tooltip title={translate('SHIP_CAPTURED_TOOLTIP')} arrow>
      <FlagIcon color="warning" sx={{ fontSize, verticalAlign: 'middle' }} />
    </Tooltip>
  )
}

export default CapturedIcon
