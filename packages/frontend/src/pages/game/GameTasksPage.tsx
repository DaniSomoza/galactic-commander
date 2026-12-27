import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Pagination from '@mui/material/Pagination'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import RefreshIcon from '@mui/icons-material/Refresh'

import {
  getTasksResponseType,
  TaskLogStatus,
  taskLogStatuses
} from 'game-api-microservice/src/types/TaskLog'

import Loader from '../../components/loader/Loader'
import TaskLogDetails from '../../components/task-log/TaskLogDetails'
import TaskLogList from '../../components/task-log/TaskLogList'
import { getTasks } from '../../endpoints/game/taskEndpoints'
import { useTranslations } from '../../store/TranslationContext'

// status and days that the player selects. The days are in the time zone of the browser.
type View = { status: TaskLogStatus; from: string; to: string; page: number }

// the calendar icon of the browser is black without it
const DATE_SX = { colorScheme: (theme: Theme) => theme.palette.mode }

const toTime = (day: string, time: string) =>
  day ? new Date(`${day}T${time}`).getTime() : undefined

function GameTasksPage() {
  const { translate } = useTranslations()
  const [view, setView] = useState<View>({ status: 'FINISHED', from: '', to: '', page: 1 })
  const [log, setLog] = useState<getTasksResponseType>()
  const [hasError, setHasError] = useState(false)
  const [selectedTaskId, setSelectedTaskId] = useState<string>()

  const { status, from, to, page } = view
  const isRangeInvalid = !!from && !!to && to < from

  useEffect(() => {
    if (isRangeInvalid) {
      return
    }
    // A response older than the last request is ignored.
    let isCurrent = true
    getTasks({ status, from: toTime(from, '00:00:00'), to: toTime(to, '23:59:59.999'), page })
      .then(({ data }) => {
        if (isCurrent) {
          setHasError(false)
          setLog(data)
        }
      })
      .catch(() => {
        if (isCurrent) {
          setLog(undefined)
          setHasError(true)
        }
      })
    return () => {
      isCurrent = false
    }
    // a new view with the same values reloads the tasks
  }, [view, status, from, to, page, isRangeInvalid])

  function changeFilter(changes: Partial<View>) {
    setSelectedTaskId(undefined)
    setView({ ...view, page: 1, ...changes })
  }

  const selectedTask = log?.tasks.find(({ taskId }) => taskId === selectedTaskId)

  return (
    <Stack sx={{ gap: 1 }}>
      <Paper variant="outlined" sx={{ padding: 1.5 }}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'flex-start' }}>
          <TextField
            select
            size="small"
            label={translate('TASK_LOG_FILTER_STATUS')}
            value={status}
            onChange={(event) => changeFilter({ status: event.target.value as TaskLogStatus })}
            sx={{ minWidth: 170 }}
          >
            {taskLogStatuses.map((status) => (
              <MenuItem key={status} value={status}>
                {translate(`TASK_LOG_FILTER_${status}`)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            type="date"
            size="small"
            label={translate('TASK_LOG_FILTER_FROM')}
            value={from}
            onChange={(event) => changeFilter({ from: event.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={DATE_SX}
          />
          <TextField
            type="date"
            size="small"
            label={translate('TASK_LOG_FILTER_TO')}
            value={to}
            onChange={(event) => changeFilter({ to: event.target.value })}
            error={isRangeInvalid}
            helperText={isRangeInvalid ? translate('TASK_LOG_INVALID_RANGE') : undefined}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={DATE_SX}
          />
          <Box sx={{ flexGrow: 1 }} />
          <Tooltip title={translate('TASK_LOG_REFRESH')}>
            <IconButton
              aria-label={translate('TASK_LOG_REFRESH')}
              onClick={() => setView({ ...view })}
            >
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Paper>

      {hasError && <Alert severity="error">{translate('TASK_LOG_LOAD_ERROR')}</Alert>}

      {!log && !hasError && <Loader isLoading />}

      {log && (
        <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
          <Paper variant="outlined" sx={{ width: 260, flexShrink: 0 }}>
            {log.tasks.length > 0 ? (
              <Box sx={{ maxHeight: '70vh', overflow: 'auto' }}>
                <TaskLogList
                  tasks={log.tasks}
                  selectedTaskId={selectedTaskId}
                  onSelect={setSelectedTaskId}
                />
              </Box>
            ) : (
              <Typography
                variant="body2"
                color="textSecondary"
                sx={{ textAlign: 'center', padding: 2 }}
              >
                {translate('TASK_LOG_EMPTY')}
              </Typography>
            )}
            {log.pages > 1 && (
              <Pagination
                size="small"
                siblingCount={0}
                page={page}
                count={log.pages}
                onChange={(_event, page) => changeFilter({ page })}
                sx={{ padding: 1, '& ul': { justifyContent: 'center', flexWrap: 'nowrap' } }}
              />
            )}
          </Paper>

          <Paper variant="outlined" sx={{ flexGrow: 1, minWidth: 0, padding: 2 }}>
            {selectedTask ? (
              <TaskLogDetails task={selectedTask} />
            ) : (
              <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
                {translate('TASK_LOG_SELECT')}
              </Typography>
            )}
          </Paper>
        </Stack>
      )}
    </Stack>
  )
}

export default GameTasksPage
