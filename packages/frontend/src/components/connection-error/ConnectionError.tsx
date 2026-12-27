import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { useTranslations } from '../../store/TranslationContext'

function ConnectionError({ onRetry }: { onRetry: () => void }) {
  const { translate } = useTranslations()

  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          {translate('CONNECTION_ERROR_RETRY')}
        </Button>
      }
    >
      {translate('CONNECTION_ERROR')}
    </Alert>
  )
}

export default ConnectionError
