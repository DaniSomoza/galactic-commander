import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'

import { useTranslations } from '../../store/TranslationContext'

// The browser only allows copying in HTTPS or localhost. The id can always be selected by hand.
function TaskId({ taskId }: { taskId: string }) {
  const { translate } = useTranslations()
  const [isCopied, setIsCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(taskId)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
    }
  }

  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
      <Typography variant="caption" color="textSecondary">
        {translate('TASK_LOG_ID')}
      </Typography>
      <Typography variant="caption" sx={{ userSelect: 'all', fontFamily: 'monospace' }}>
        {taskId}
      </Typography>
      <Tooltip title={translate(isCopied ? 'TASK_LOG_ID_COPIED' : 'TASK_LOG_COPY_ID')}>
        <IconButton size="small" aria-label={translate('TASK_LOG_COPY_ID')} onClick={copy}>
          {isCopied ? (
            <CheckIcon color="success" fontSize="inherit" />
          ) : (
            <ContentCopyIcon fontSize="inherit" />
          )}
        </IconButton>
      </Tooltip>
    </Stack>
  )
}

export default TaskId
