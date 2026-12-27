import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import CancelIcon from '@mui/icons-material/Cancel'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import ScheduleIcon from '@mui/icons-material/Schedule'

import { TaskLogEntryType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'
import formatTimestamp from '../../utils/formatTimestamp'
import { getTaskSubject, getTaskTitle, statusColor } from './taskLogText'

type TaskLogListProps = {
  tasks: TaskLogEntryType[]
  selectedTaskId?: string
  onSelect: (taskId: string) => void
}

const statusIcon = {
  PROCESSED: CheckCircleIcon,
  ERROR: CancelIcon,
  CANCELLED: RemoveCircleIcon,
  PENDING: ScheduleIcon
}

function TaskLogList({ tasks, selectedTaskId, onSelect }: TaskLogListProps) {
  const { translate } = useTranslations()

  return (
    <List disablePadding aria-label={translate('NAV_BAR_GAME_LOG')}>
      {tasks.map((task) => {
        const StatusIcon = statusIcon[task.status]
        const date = task.processedAt ?? task.executeTaskAt
        const subject = getTaskSubject(task, translate)

        return (
          <ListItemButton
            key={task.taskId}
            selected={task.taskId === selectedTaskId}
            onClick={() => onSelect(task.taskId)}
            divider
          >
            <ListItemIcon sx={{ minWidth: 36 }}>
              <StatusIcon
                fontSize="small"
                color={statusColor[task.status]}
                titleAccess={translate(`TASK_LOG_STATUS_${task.status}`)}
              />
            </ListItemIcon>
            <ListItemText
              primary={getTaskTitle(task, translate)}
              secondary={
                <>
                  {subject && (
                    <>
                      {subject}
                      <br />
                    </>
                  )}
                  {date ? formatTimestamp(date) : translate('TASK_LOG_AS_SOON_AS_POSSIBLE')}
                </>
              }
              slotProps={{ primary: { sx: { fontSize: 14 } }, secondary: { sx: { fontSize: 12 } } }}
            />
          </ListItemButton>
        )
      })}
    </List>
  )
}

export default TaskLogList
