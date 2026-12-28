import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import AssignmentIcon from '@mui/icons-material/Assignment'

import { TaskLogResultType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'
import InboxBattleReport from '../battle/InboxBattleReport'
import InboxExplorationReport from '../exploration-report/InboxExplorationReport'

// Opens the battle or exploration report. It belongs to the inbox, so the server does not send its
// id if the player has deleted the message.
function TaskReport({ result }: { result: TaskLogResultType }) {
  const { translate } = useTranslations()
  const [isOpen, setIsOpen] = useState(false)
  const { reportId, explorationMessageId } = result

  if (!reportId && !explorationMessageId) {
    return null
  }
  return (
    <>
      <Button size="small" startIcon={<AssignmentIcon />} onClick={() => setIsOpen(true)}>
        {translate(reportId ? 'TASK_LOG_BATTLE_REPORT' : 'TASK_LOG_EXPLORATION_REPORT')}
      </Button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} maxWidth="md" fullWidth>
        <DialogContent>
          {reportId && <InboxBattleReport reportId={reportId} />}
          {!reportId && explorationMessageId && (
            <InboxExplorationReport messageId={explorationMessageId} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsOpen(false)}>
            {translate('EXPLORE_PLANET_DIALOG_CLOSE')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default TaskReport
