import { useState } from 'react'
import { Navigate } from 'react-router'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Grid from '@mui/material/Grid'
import Link from '@mui/material/Link'
import Button from '@mui/material/Button'

import { GAME_DASHBOARD_PATH, REGISTER_PATH } from '../../routes/routes'
import useAccountLanguage from '../../hooks/useAccountLanguage'
import { useAuthorization } from '../../store/AuthorizationContext'
import { useTranslations } from '../../store/TranslationContext'
import { getAuthErrorKey } from '../../utils/apiErrors'

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [error, setError] = useState<string>()
  const [isSending, setIsSending] = useState(false)

  const { translate } = useTranslations()
  const applyAccountLanguage = useAccountLanguage()
  const { login, sessionToken, isSessionRejected } = useAuthorization()

  const handleSubmitLogin: React.FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault()

    setError(undefined)
    setIsSending(true)

    try {
      const { user } = await login(email, password)
      applyAccountLanguage(user)
    } catch (error) {
      setError(getAuthErrorKey(error))
      setIsSending(false)
    }
  }

  if (sessionToken) {
    return <Navigate to={GAME_DASHBOARD_PATH} replace />
  }

  const notice = isSessionRejected ? 'AUTH_SESSION_CLOSED' : undefined

  return (
    <Container component="main" maxWidth="xs" disableGutters>
      <Box
        component="section"
        sx={{
          marginTop: 4
        }}
      >
        <Paper variant="outlined">
          <Box
            sx={{
              padding: 2
            }}
          >
            <Typography component="h1" variant="h5">
              {translate('AUTH_LOGIN_TITLE')}
            </Typography>

            <Box component="form" noValidate onSubmit={handleSubmitLogin} sx={{ mt: 3 }}>
              {(error || notice) && (
                <Alert severity={error ? 'error' : 'info'} sx={{ mb: 2 }}>
                  {translate(error ?? notice!)}
                </Alert>
              )}

              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    fullWidth
                    id="email"
                    label={translate('AUTH_EMAIL')}
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <TextField
                    id="password"
                    label={translate('AUTH_PASSWORD')}
                    value={password}
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    fullWidth
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Grid>
              </Grid>

              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={isSending}
                sx={{ mt: 3, mb: 2 }}
              >
                {translate('AUTH_LOGIN_BUTTON')}
              </Button>

              <Grid
                container
                sx={{
                  justifyContent: 'flex-end'
                }}
              >
                <Grid>
                  <Typography>
                    {translate('AUTH_NO_ACCOUNT')}{' '}
                    <Link href={REGISTER_PATH} variant="body2">
                      {translate('AUTH_GO_TO_REGISTER')}
                    </Link>
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  )
}

export default LoginPage
