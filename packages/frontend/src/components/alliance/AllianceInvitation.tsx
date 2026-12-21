import { useEffect, useState } from 'react'
import { Alert, Stack, Typography, Button } from '@mui/material'
import type { MessageType } from 'game-api-microservice/src/types/Message'
import { useTranslations } from '../../store/TranslationContext'
import { useMessages } from '../../store/MessagesContext'
import formatTimestamp from '../../utils/formatTimestamp'
import useAlliance from './useAlliance'

export default function AllianceInvitation({
  message
}: {
  message: MessageType<'ALLIANCE_INVITATION'>
}) {
  const { translate: t } = useTranslations()
  const { loadMessages } = useMessages()
  const { alliance, error, send, busy, notice } = useAlliance()
  const { sender, name, accepted, expiresAt } = message.data
  const [expired, setExpired] = useState(() => Date.now() >= expiresAt)
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [expiresAt])
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start', pr: 4 }}>
      <Typography variant="h5">{name}</Typography>
      <Typography>{t('ALLY_FROM', sender, name)}</Typography>
      <Typography color="text.secondary">{t('ALLY_UNTIL', formatTimestamp(expiresAt))}</Typography>
      {error && <Alert severity="error">{t(error)}</Alert>}
      {accepted || notice ? (
        <Alert severity="success">{t('ALLY_JOINED')}</Alert>
      ) : expired ? (
        <Alert severity="warning">{t('ALLY_EXPIRED')}</Alert>
      ) : alliance ? (
        <Alert severity="info">{t('ALLY_LEAVE_FIRST')}</Alert>
      ) : (
        <Button
          variant="contained"
          disabled={busy || alliance === undefined}
          onClick={async () => {
            if (await send({ action: 'accept', messageId: message.messageId })) {
              await loadMessages().catch(() => undefined)
            }
          }}
        >
          {t('ALLY_ACCEPT')}
        </Button>
      )}
    </Stack>
  )
}
