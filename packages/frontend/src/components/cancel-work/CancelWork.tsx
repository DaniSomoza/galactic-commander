import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import CancelRoundedIcon from '@mui/icons-material/CancelRounded'

import { useTranslations } from '../../store/TranslationContext'
import CancelWorkDialog from './CancelWorkDialog'

type CancelWorkProps = {
  // translated name of the active research or units
  name: string
  taskId: string
  executeTaskAt: number
  onCancel: (taskId: string) => Promise<void>
}

// Button of the active research and builds. The refund is confirmed in a dialog.
function CancelWork({ name, taskId, executeTaskAt, onCancel }: CancelWorkProps) {
  const { translate } = useTranslations()
  const [isOpen, setIsOpen] = useState(false)

  const label = translate('CANCEL_WORK_BUTTON', name)

  return (
    <>
      <Tooltip title={label} arrow>
        <IconButton
          size="small"
          onClick={() => setIsOpen(true)}
          aria-label={label}
          color="inherit"
          sx={{ fontSize: '18px', padding: 0.25 }}
        >
          <CancelRoundedIcon color="error" fontSize="inherit" />
        </IconButton>
      </Tooltip>

      {isOpen && (
        <CancelWorkDialog
          name={name}
          taskId={taskId}
          executeTaskAt={executeTaskAt}
          onCancel={onCancel}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}

export default CancelWork
