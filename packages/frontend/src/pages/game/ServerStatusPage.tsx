import { useCallback, useState } from 'react'
import Alert from '@mui/material/Alert'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'

import { ServerPeriodType, ServerStatusType } from 'game-api-microservice/src/types/ServerStatus'
import { SecondStats } from 'game-engine/src/domain/types/IEngineStats'

import FleetDetails, { FleetDetail } from '../../components/active-fleet/FleetDetails'
import Loader from '../../components/loader/Loader'
import { getServerStatus } from '../../endpoints/game/gameEndpoints'
import usePolling from '../../hooks/usePolling'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import formatTimer from '../../utils/formatTimer'
import formatTimestamp from '../../utils/formatTimestamp'
import millisToSeconds from '../../utils/millisToSeconds'

const REFRESH_INTERVAL = 10_000

const healthColor = { OK: 'success', WARNING: 'warning', CRITICAL: 'error' } as const

const formatAmount = (amount: number) => formatNumber(amount, true)
const formatMs = (time: number) => `${formatAmount(time)} ms`
const formatLag = (lagMs: number) => formatTimer(millisToSeconds(lagMs))

function ServerStatusPage() {
  const { translate } = useTranslations()
  const [status, setStatus] = useState<ServerStatusType>()
  const [hasError, setHasError] = useState(false)
  const [period, setPeriod] = useState<'lastDay' | 'total'>('lastDay')

  const loadStatus = useCallback(() => {
    getServerStatus()
      .then(({ data }) => {
        setStatus(data.status)
        setHasError(false)
      })
      .catch(() => setHasError(true))
  }, [])
  usePolling(loadStatus, REFRESH_INTERVAL)

  // an old status could say that everything is right
  if (hasError) {
    return <Alert severity="error">{translate('SERVER_STATUS_NO_ANSWER')}</Alert>
  }
  if (!status) {
    return <Loader isLoading />
  }

  return (
    <Stack sx={{ gap: 1 }}>
      <CurrentStatus status={status} />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={period}
        onChange={(_event, value) => value && setPeriod(value)}
        sx={{ alignSelf: 'center' }}
      >
        <ToggleButton value="lastDay">{translate('SERVER_STATUS_LAST_DAY')}</ToggleButton>
        <ToggleButton value="total">{translate('SERVER_STATUS_TOTAL')}</ToggleButton>
      </ToggleButtonGroup>
      <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
        {period === 'lastDay'
          ? translate('SERVER_STATUS_LAST_DAY_HELP', formatTimestamp(status.lastDayFrom))
          : translate('SERVER_STATUS_TOTAL_HELP')}
      </Typography>
      <Performance period={status[period]} />
      <SlowestSeconds period={status[period]} />
    </Stack>
  )
}

function CurrentStatus({ status }: { status: ServerStatusType }) {
  const { translate } = useTranslations()
  const { health, blocked, blockedSecond, failingTasks } = status

  return (
    <Paper variant="outlined" sx={{ padding: 1.5 }}>
      <Stack sx={{ gap: 1.5 }}>
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
          <Typography variant="h6">{translate('SERVER_STATUS_NOW')}</Typography>
          <Chip
            size="small"
            color={healthColor[health]}
            label={translate(
              failingTasks.length ? 'SERVER_STATUS_BLOCKED' : `SERVER_STATUS_${health}`
            )}
          />
        </Stack>

        <FleetDetails
          units={[]}
          details={[
            { label: translate('SERVER_STATUS_LAG'), value: formatLag(status.lagMs) },
            {
              label: translate('SERVER_STATUS_LAST_SECOND'),
              value: formatTimestamp(status.lastProcessedTime)
            },
            { label: translate('SERVER_STATUS_PENDING'), value: formatAmount(status.pendingTasks) },
            { label: translate('SERVER_STATUS_OVERDUE'), value: formatAmount(status.overdueTasks) }
          ]}
        />

        {failingTasks.map(({ taskId, type, error, attempts, firstFailedAt }) => (
          <Alert key={taskId} severity="error">
            {translate(
              'SERVER_STATUS_FAILING_TASK',
              translate(`TASK_LOG_${type}`),
              formatAmount(attempts),
              formatTimestamp(firstFailedAt),
              error,
              taskId
            )}
          </Alert>
        ))}
        {blockedSecond && (
          <Stack>
            <Typography variant="body2" color="textSecondary">
              {translate('SERVER_STATUS_BLOCKED_SECOND')}
            </Typography>
            <SecondDetails stats={blockedSecond} />
          </Stack>
        )}
        {(blocked.fleets > 0 || blocked.researches > 0 || blocked.builds > 0) && (
          <Alert severity="warning">
            {translate(
              'SERVER_STATUS_UNFINISHED',
              blocked.fleets,
              blocked.researches,
              blocked.builds
            )}
          </Alert>
        )}
      </Stack>
    </Paper>
  )
}

function Performance({ period }: { period: ServerPeriodType }) {
  const { translate } = useTranslations()
  const { longest, maxLag, mostTasks } = period

  const details: FleetDetail[] = [
    { label: translate('SERVER_STATUS_PROCESSED'), value: formatAmount(period.processed) },
    { label: translate('SERVER_STATUS_REJECTED'), value: formatAmount(period.rejected) },
    { label: translate('SERVER_STATUS_FAILED'), value: formatAmount(period.failedTasks) },
    { label: translate('SERVER_STATUS_FAILED_CYCLES'), value: formatAmount(period.failedCycles) },
    { label: translate('SERVER_STATUS_SECONDS'), value: formatAmount(period.seconds) },
    { label: translate('SERVER_STATUS_SLOW_SECONDS'), value: formatAmount(period.slowSeconds) }
  ]
  if (longest && maxLag && mostTasks) {
    const addDate = (value: string, second: number) => `${value} (${formatTimestamp(second)})`
    details.push(
      { label: translate('SERVER_STATUS_MEAN'), value: formatMs(period.meanMs) },
      { label: translate('SERVER_STATUS_P95'), value: formatMs(period.p95Ms) },
      { label: translate('SERVER_STATUS_P99'), value: formatMs(period.p99Ms) },
      {
        label: translate('SERVER_STATUS_LONGEST'),
        value: addDate(formatMs(longest.value), longest.second)
      },
      {
        label: translate('SERVER_STATUS_MAX_LAG'),
        value: addDate(formatLag(maxLag.value), maxLag.second)
      },
      {
        label: translate('SERVER_STATUS_MOST_TASKS'),
        value: addDate(formatAmount(mostTasks.value), mostTasks.second)
      }
    )
  }

  return (
    <Paper variant="outlined" sx={{ padding: 1.5 }}>
      <Typography variant="h6">{translate('SERVER_STATUS_PERFORMANCE')}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ marginBottom: 1.5 }}>
        {translate('SERVER_STATUS_PERFORMANCE_HELP')}
      </Typography>
      <FleetDetails units={[]} details={details} />
    </Paper>
  )
}

function SlowestSeconds({ period }: { period: ServerPeriodType }) {
  const { translate } = useTranslations()

  return (
    <Paper variant="outlined" sx={{ padding: 1.5 }}>
      <Typography variant="h6">{translate('SERVER_STATUS_SLOWEST')}</Typography>
      {period.slowest.map((stats) => (
        <SecondDetails key={`${stats.second}-${stats.startedAt}`} stats={stats} />
      ))}
      {!period.slowest.length && (
        <Typography variant="body2" color="textSecondary">
          {translate('SERVER_STATUS_EMPTY')}
        </Typography>
      )}
    </Paper>
  )
}

function SecondDetails({ stats }: { stats: SecondStats }) {
  const { translate } = useTranslations()

  return (
    <Stack sx={{ gap: 1, borderTop: 1, borderColor: 'divider', marginTop: 1.5, paddingTop: 1.5 }}>
      <Typography variant="subtitle2">
        {formatTimestamp(stats.second)} · {formatMs(stats.durationMs)}
      </Typography>
      <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>
        {Object.entries(stats.tasksByType).map(([type, amount]) => (
          <Chip
            key={type}
            size="small"
            variant="outlined"
            label={`${formatAmount(amount)} × ${translate(`TASK_LOG_${type}`)}`}
          />
        ))}
      </Stack>
      <FleetDetails
        units={[]}
        details={[
          ...(stats.version
            ? [{ label: translate('SERVER_STATUS_VERSION'), value: stats.version }]
            : []),
          {
            label: translate('SERVER_STATUS_STARTED_AT'),
            value: formatTimestamp(stats.startedAt)
          },
          { label: translate('SERVER_STATUS_LAG_START'), value: formatLag(stats.lagStartMs) },
          { label: translate('SERVER_STATUS_LAG_END'), value: formatLag(stats.lagEndMs) },
          ...[
            { label: translate('SERVER_STATUS_REJECTED'), amount: stats.rejected },
            { label: translate('SERVER_STATUS_RETRIES'), amount: stats.retries },
            { label: translate('SERVER_STATUS_FAILURES'), amount: stats.failures },
            { label: translate('SERVER_STATUS_BATTLES'), amount: stats.battles },
            { label: translate('SERVER_STATUS_BATTLE_PLAYERS'), amount: stats.battlePlayers },
            { label: translate('SERVER_STATUS_BATTLE_UNITS'), amount: stats.battleUnits }
          ]
            .filter(({ amount }) => amount > 0)
            .map(({ label, amount }) => ({ label, value: formatAmount(amount) }))
        ]}
      />
    </Stack>
  )
}

export default ServerStatusPage
