import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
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
  taskLogCategories,
  TaskLogCategory,
  TaskLogStatus,
  taskLogStatuses
} from 'game-api-microservice/src/types/TaskLog'

import Loader from '../../components/loader/Loader'
import TaskLogEntry from '../../components/task-log/TaskLogEntry'
import { getTasks } from '../../endpoints/game/taskEndpoints'
import { useTranslations } from '../../store/TranslationContext'

// Filters that the player selects. The days are in the time zone of the browser.
type View = {
  status: TaskLogStatus
  category: TaskLogCategory | ''
  from: string
  to: string
  page: number
}

// the calendar icon of the browser is black without it
const DATE_SX = { minWidth: 146, colorScheme: (theme: Theme) => theme.palette.mode }

const toTime = (day: string, time: string) =>
  day ? new Date(`${day}T${time}`).getTime() : undefined

function GameTasksPage() {
  const { translate } = useTranslations()
  const [view, setView] = useState<View>({
    status: 'FINISHED',
    category: '',
    from: '',
    to: '',
    page: 1
  })
  const [log, setLog] = useState<getTasksResponseType>()
  const [hasError, setHasError] = useState(false)

  const { status, category, from, to, page } = view
  const isRangeInvalid = !!from && !!to && to < from

  useEffect(() => {
    if (isRangeInvalid) {
      return
    }
    // A response older than the last request is ignored.
    let isCurrent = true
    getTasks({
      status,
      category: category || undefined,
      from: toTime(from, '00:00:00'),
      to: toTime(to, '23:59:59.999'),
      page
    })
      .then(({ data }) => {
        if (!isCurrent) {
          return
        }
        // Tasks can leave the list since the last request. Each new request asks for a smaller page.
        const lastPage = Math.max(1, data.pages)
        if (page > lastPage) {
          setView({ ...view, page: lastPage })
          return
        }
        setHasError(false)
        setLog(data)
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
  }, [view, status, category, from, to, page, isRangeInvalid])

  function changeFilter(changes: Partial<View>) {
    setView({ ...view, page: 1, ...changes })
  }

  return (
    <Stack sx={{ gap: 1 }}>
      <Paper variant="outlined" sx={{ padding: 1.5 }}>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
          <TextField
            select
            size="small"
            label={translate('TASK_LOG_FILTER_STATUS')}
            value={status}
            onChange={(event) => changeFilter({ status: event.target.value as TaskLogStatus })}
            sx={{ minWidth: 134 }}
          >
            {taskLogStatuses.map((status) => (
              <MenuItem key={status} value={status}>
                {translate(`TASK_LOG_FILTER_${status}`)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={translate('TASK_LOG_FILTER_CATEGORY')}
            value={category}
            onChange={(event) => changeFilter({ category: event.target.value as View['category'] })}
            sx={{ minWidth: 120 }}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">{translate('TASK_LOG_CATEGORY_ALL')}</MenuItem>
            {taskLogCategories.map((category) => (
              <MenuItem key={category} value={category}>
                {translate(`TASK_LOG_CATEGORY_${category}`)}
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

      {log?.tasks.map((task) => (
        <TaskLogEntry key={task.taskId} task={task} />
      ))}

      {log?.tasks.length === 0 && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center', padding: 2 }}>
          {translate('TASK_LOG_EMPTY')}
        </Typography>
      )}

      {!!log && log.pages > 1 && (
        <Pagination
          page={page}
          count={log.pages}
          onChange={(_event, page) => setView({ ...view, page })}
          sx={{ alignSelf: 'center' }}
        />
      )}
    </Stack>
  )
}

export default GameTasksPage
