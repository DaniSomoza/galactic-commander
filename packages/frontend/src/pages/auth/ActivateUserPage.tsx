import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'

import { activateUser } from '../../endpoints/auth/authEndpoints'
import Loader from '../../components/loader/Loader'
import useAccountLanguage from '../../hooks/useAccountLanguage'
import { LOGIN_PATH } from '../../routes/routes'
import { useTranslations } from '../../store/TranslationContext'
import { getAuthErrorKey } from '../../utils/apiErrors'

const ACTIVATED = 'AUTH_ACTIVATED'
const CONNECTION_ERROR = 'AUTH_ERROR_CONNECTION'

function ActivateUserPage() {
  const [queryParams] = useSearchParams()
  const activationCode = queryParams.get('activationCode')
  const { translate } = useTranslations()
  const applyAccountLanguage = useAccountLanguage()
  const [result, setResult] = useState<string | undefined>(
    activationCode ? undefined : 'AUTH_ERROR_ACTIVATION_CODE'
  )

  const activate = useCallback(async () => {
    if (activationCode) {
      try {
        const { data } = await activateUser(activationCode)
        applyAccountLanguage(data.user)
        setResult(ACTIVATED)
      } catch (error) {
        setResult(getAuthErrorKey(error))
      }
    }
  }, [activationCode, applyAccountLanguage])

  useEffect(() => {
    activate()
  }, [activate])

  return (
    <Container component="main" maxWidth="xs" disableGutters>
      {result ? (
        <Stack sx={{ marginTop: 4, gap: 2 }}>
          <Alert severity={result === ACTIVATED ? 'success' : 'error'}>{translate(result)}</Alert>
          {result === CONNECTION_ERROR && (
            <Button variant="contained" onClick={activate}>
              {translate('CONNECTION_ERROR_RETRY')}
            </Button>
          )}
          <Button href={LOGIN_PATH}>{translate('AUTH_GO_TO_LOGIN')}</Button>
        </Stack>
      ) : (
        <Loader isLoading loadingText={translate('AUTH_ACTIVATING')} />
      )}
    </Container>
  )
}

export default ActivateUserPage
