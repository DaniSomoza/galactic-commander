import EditOutlined from '@mui/icons-material/EditOutlined'
import { useState, useRef } from 'react'
import {
  Alert,
  Box,
  Button,
  IconButton,
  Tooltip,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import type { AllianceView } from 'game-api-microservice/src/utils/cleanAllianceFields'
import { useTranslations } from '../../store/TranslationContext'
import type useAlliance from './useAlliance'

async function resize(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2097152) {
    throw new Error()
  }
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error()
    }
    let scale = Math.min(1, 960 / image.width, 360 / image.height)
    for (let i = 0; i < 6; i++) {
      canvas.width = Math.max(1, Math.floor(image.width * scale))
      canvas.height = Math.max(1, Math.floor(image.height * scale))
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      const png = canvas.toDataURL('image/png')
      if (png.length <= 280000) {
        return png
      }
      scale *= 0.75
    }
    throw new Error()
  } finally {
    image.close()
  }
}

export function Description({ text }: { text: string }) {
  return (
    <Typography component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {text.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g).map((part, i) => {
        if (i % 2 === 0) {
          return part
        }
        return part.startsWith('**') ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <em key={i}>{part.slice(1, -1)}</em>
        )
      })}
    </Typography>
  )
}

export default function AllianceProfile({
  alliance,
  send,
  busy
}: { alliance: AllianceView } & Pick<ReturnType<typeof useAlliance>, 'send' | 'busy'>) {
  const { translate: t } = useTranslations()
  const [editing, setEditing] = useState(false)
  const [description, setDescription] = useState(alliance.description)
  const [cover, setCover] = useState(alliance.cover)
  const [invalid, setInvalid] = useState(false)
  const [loading, setLoading] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  function format(mark: string) {
    const el = input.current
    if (!el) {
      return
    }
    const { selectionStart: a, selectionEnd: b } = el
    const value =
      description.slice(0, a) + mark + description.slice(a, b) + mark + description.slice(b)
    if (value.length > 2000) {
      return
    }
    setDescription(value)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + mark.length, b + mark.length)
    })
  }
  return (
    <Paper variant="outlined">
      <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
        <Box
          sx={{
            minHeight: 130,
            borderRadius: 2,
            background: 'radial-gradient(ellipse at top right,#365780,transparent 65%),#101d34',
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden'
          }}
        >
          {cover ? (
            <Box
              component="img"
              alt={alliance.name}
              src={cover}
              sx={{ width: '100%', maxHeight: 360, objectFit: 'contain' }}
            />
          ) : (
            <Typography variant="h2" color="white">
              {alliance.name.slice(0, 2).toUpperCase()}
            </Typography>
          )}
        </Box>
        {alliance.isFounder && (
          <Stack direction="row" spacing={1}>
            <Button component="label" disabled={busy || loading}>
              {t('ALLY_COVER')}
              <input
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) {
                    return
                  }
                  e.target.value = ''
                  setLoading(true)
                  setInvalid(false)
                  try {
                    setCover(await resize(file))
                  } catch {
                    setInvalid(true)
                  } finally {
                    setLoading(false)
                  }
                }}
              />
            </Button>
            {cover && (
              <Button disabled={busy || loading} onClick={() => setCover('')}>
                {t('ALLY_REMOVE')}
              </Button>
            )}
          </Stack>
        )}
        {invalid && <Alert severity="warning">{t('ALLY_IMAGE_ERROR')}</Alert>}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h5">{t('ALLY_ABOUT')}</Typography>
          {alliance.isFounder && !editing && (
            <Tooltip title={t('ALLY_EDIT_DESCRIPTION')}>
              <IconButton
                size="small"
                aria-label={t('ALLY_EDIT_DESCRIPTION')}
                onClick={() => setEditing(true)}
              >
                <EditOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
        <Description text={description || t('ALLY_EMPTY')} />
        {alliance.isFounder && editing && (
          <>
            <Stack direction="row">
              <Button onClick={() => format('**')}>
                <strong>{t('ALLY_BOLD')}</strong>
              </Button>
              <Button onClick={() => format('_')}>
                <em>{t('ALLY_ITALIC')}</em>
              </Button>
            </Stack>
            <TextField
              autoFocus
              inputRef={input}
              label={t('ALLY_ABOUT')}
              multiline
              minRows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              helperText={description.length + ' / 2000'}
            />
            <Button
              disabled={busy}
              onClick={() => {
                setDescription(alliance.description)
                setEditing(false)
              }}
            >
              {t('ALLY_CANCEL')}
            </Button>
          </>
        )}
        {alliance.isFounder && (editing || cover !== alliance.cover) && (
          <Button
            variant="contained"
            disabled={
              busy || loading || (cover === alliance.cover && description === alliance.description)
            }
            onClick={async () => {
              if (await send({ action: 'edit', allianceId: alliance.id, cover, description })) {
                setEditing(false)
              }
            }}
          >
            {t('ALLY_SAVE')}
          </Button>
        )}
      </Stack>
    </Paper>
  )
}
