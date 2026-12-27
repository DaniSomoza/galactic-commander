import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import Link from '@mui/material/Link'
import Button from '@mui/material/Button'

import type { Language } from 'auth-microservice/src/types/User'

import { registerUser } from '../../endpoints/auth/authEndpoints'
import { LOGIN_PATH } from '../../routes/routes'
import { useTranslations } from '../../store/TranslationContext'
import { getAuthErrorKey } from '../../utils/apiErrors'

function RegisterPage() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [error, setError] = useState<string>()
  const [isSending, setIsSending] = useState(false)

  const { translate, language, setLanguage } = useTranslations()

  const [showCheckYourEmail, setShowCheckYourEmail] = useState(false)

  const handleSubmitRegister: React.FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault()

    setError(undefined)
    setIsSending(true)

    try {
      await registerUser(username, email, password, language)
      setShowCheckYourEmail(true)
    } catch (error) {
      setError(getAuthErrorKey(error))
    }
    setIsSending(false)
  }

  return (
    <Container component="main" maxWidth="xs" disableGutters>
      <Box
        component="section"
        sx={{
          marginTop: 4
        }}
      >
        <Paper variant="outlined">
          {!showCheckYourEmail ? (
            <Box
              sx={{
                padding: 2
              }}
            >
              <Typography component="h1" variant="h5">
                {translate('AUTH_REGISTER_TITLE')}
              </Typography>

              <Box component="form" noValidate onSubmit={handleSubmitRegister} sx={{ mt: 3 }}>
                {error && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {translate(error)}
                  </Alert>
                )}

                <Grid container spacing={2}>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      select
                      fullWidth
                      id="language"
                      name="language"
                      label={translate('AUTH_LANGUAGE')}
                      helperText={translate('AUTH_LANGUAGE_HELP')}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as Language)}
                    >
                      <MenuItem value="spanish">Español</MenuItem>
                      <MenuItem value="english">English</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      name="userName"
                      required
                      fullWidth
                      id="userName"
                      label={translate('AUTH_USERNAME')}
                      helperText={translate('AUTH_USERNAME_HELP')}
                      autoFocus
                    />
                  </Grid>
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
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      id="password"
                      label={translate('AUTH_PASSWORD')}
                      helperText={translate('AUTH_PASSWORD_HELP')}
                      value={password}
                      name="password"
                      type="password"
                      autoComplete="new-password"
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
                  {translate('AUTH_REGISTER_BUTTON')}
                </Button>
                <Grid
                  container
                  sx={{
                    justifyContent: 'flex-end'
                  }}
                >
                  <Grid>
                    <Typography>
                      {translate('AUTH_HAS_ACCOUNT')}{' '}
                      <Link href={LOGIN_PATH} variant="body2">
                        {translate('AUTH_GO_TO_LOGIN')}
                      </Link>
                    </Typography>
                  </Grid>
                </Grid>
              </Box>
            </Box>
          ) : (
            <Box
              sx={{
                padding: 2,
                textAlign: 'center'
              }}
            >
              <Typography component="h1" variant="h5" gutterBottom>
                {translate('AUTH_CHECK_EMAIL_TITLE')}
              </Typography>

              <Typography gutterBottom sx={{ overflowWrap: 'anywhere' }}>
                {translate('AUTH_CHECK_EMAIL', email)}
              </Typography>

              <Typography variant="body2" color="textSecondary">
                {translate('AUTH_CHECK_EMAIL_SPAM')}
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Container>
  )
}

export default RegisterPage
