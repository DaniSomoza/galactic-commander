import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import AssignmentIcon from '@mui/icons-material/Assignment'

import { TaskLogResultType } from 'game-api-microservice/src/types/TaskLog'

import { useMessages } from '../../store/MessagesContext'
import { useTranslations } from '../../store/TranslationContext'
import InboxBattleReport from '../battle/InboxBattleReport'
import ExplorationReport from '../exploration-report/ExplorationReport'

// Opens the battle or exploration report. It belongs to the inbox, so there is no button if the
// player has deleted the message.
function TaskReport({ result }: { result: TaskLogResultType }) {
  const { translate } = useTranslations()
  const { messages } = useMessages()
  const [isOpen, setIsOpen] = useState(false)
  const { reportId, explorationMessageId } = result

  const message = messages.find(
    (message) =>
      (message.type === 'BATTLE_REPORT_MESSAGE' && message.data.reportId === reportId) ||
      (message.type === 'EXPLORATION_REPORT_MESSAGE' && message.messageId === explorationMessageId)
  )
  if (!message) {
    return null
  }
  return (
    <>
      <Button size="small" startIcon={<AssignmentIcon />} onClick={() => setIsOpen(true)}>
        {translate(
          message.type === 'BATTLE_REPORT_MESSAGE'
            ? 'TASK_LOG_BATTLE_REPORT'
            : 'TASK_LOG_EXPLORATION_REPORT'
        )}
      </Button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} maxWidth="md" fullWidth>
        <DialogContent>
          {message.type === 'BATTLE_REPORT_MESSAGE' && (
            <InboxBattleReport reportId={message.data.reportId} />
          )}
          {message.type === 'EXPLORATION_REPORT_MESSAGE' && (
            <ExplorationReport report={message.data} />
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
