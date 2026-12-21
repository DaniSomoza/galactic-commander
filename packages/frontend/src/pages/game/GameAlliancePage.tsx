import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogTitle,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import AllianceProfile from '../../components/alliance/AllianceProfile'
import useAlliance from '../../components/alliance/useAlliance'
import { useTranslations } from '../../store/TranslationContext'

export default function GameAlliancePage() {
  const { translate: t } = useTranslations()
  const { alliance, busy, error, notice, send } = useAlliance()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [confirmation, setConfirmation] = useState<string>()
  const canLeave = alliance && (!alliance.isFounder || alliance.members.length === 1)
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 820, mx: 'auto', py: 3 }}>
      <Typography variant="overline" color="primary">
        {t('NAV_BAR_ALLIANCE')}
      </Typography>
      {error && <Alert severity="error">{t(error)}</Alert>}
      {notice && <Alert severity="success">{t(notice)}</Alert>}
      {(busy || (!error && alliance === undefined)) && <LinearProgress />}
      {alliance === null && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack
            spacing={2}
            component="form"
            onSubmit={(e) => {
              e.preventDefault()
              void send({ action: 'create', name: name.trim() })
            }}
          >
            <Typography variant="h4">{t('ALLY_CREATE')}</Typography>
            <Typography color="text.secondary">{t('ALLY_HELP')}</Typography>
            <TextField
              required
              label={t('ALLY_NAME')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 40 } }}
              helperText={t('ALLY_RULES')}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={busy || !/^[\p{L}\p{N} _-]{2,40}$/u.test(name.trim())}
            >
              {t('ALLY_CREATE')}
            </Button>
          </Stack>
        </Paper>
      )}
      {alliance && (
        <>
          <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
            {alliance.name}
          </Typography>
          <AllianceProfile key={alliance.id} alliance={alliance} busy={busy} send={send} />
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <Typography variant="h5">{t('ALLY_MEMBERS', alliance.members.length)}</Typography>
              {alliance.isFounder && (
                <Stack
                  component="form"
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1}
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (
                      await send({
                        action: 'invite',
                        allianceId: alliance.id,
                        target: target.trim()
                      })
                    ) {
                      setTarget('')
                    }
                  }}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label={t('ALLY_PLAYER')}
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 80 } }}
                  />
                  <Button type="submit" variant="outlined" disabled={busy || !target.trim()}>
                    {t('ALLY_SEND')}
                  </Button>
                </Stack>
              )}
              {alliance.members.map((member, index) => (
                <Box key={member.username}>
                  <Divider />
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ pt: 2, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
                  >
                    <Typography color="text.secondary">{index + 1}</Typography>
                    <Typography sx={{ flexGrow: 1, overflowWrap: 'anywhere' }}>
                      {member.username}
                    </Typography>
                    {member.founder && (
                      <Chip size="small" label={t('ALLY_ADMIN')} color="primary" />
                    )}
                    <Typography>{t('ALLY_POINTS', member.points.toLocaleString())}</Typography>
                    {alliance.isFounder && !member.founder && (
                      <Button
                        color="error"
                        disabled={busy}
                        onClick={() => setConfirmation(member.username)}
                      >
                        {t('ALLY_KICK')}
                      </Button>
                    )}
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Paper>
          {canLeave ? (
            <Button color="error" disabled={busy} onClick={() => setConfirmation('')}>
              {t(alliance.isFounder ? 'ALLY_DISSOLVE' : 'ALLY_LEAVE')}
            </Button>
          ) : (
            <Typography color="text.secondary">{t('ALLIANCE_FOUNDER')}</Typography>
          )}
          <Dialog open={confirmation !== undefined} onClose={() => setConfirmation(undefined)}>
            <DialogTitle>
              {confirmation
                ? t('ALLY_CONFIRM_KICK', confirmation)
                : t(
                    alliance.isFounder ? 'ALLY_CONFIRM_DISSOLVE' : 'ALLY_CONFIRM_LEAVE',
                    alliance.name
                  )}
            </DialogTitle>
            <DialogActions>
              <Button onClick={() => setConfirmation(undefined)}>{t('ALLY_CANCEL')}</Button>
              <Button
                color="error"
                disabled={busy}
                onClick={() => {
                  setConfirmation(undefined)
                  void send(
                    confirmation
                      ? { action: 'kick', allianceId: alliance.id, target: confirmation }
                      : { action: 'leave', allianceId: alliance.id }
                  )
                }}
              >
                {t('ALLY_CONFIRM')}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Stack>
  )
}
