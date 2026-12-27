import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { TaskLogEntryType, TaskLogUnitsType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import formatTimer from '../../utils/formatTimer'
import formatTimestamp from '../../utils/formatTimestamp'
import getImage from '../../utils/getImage'
import millisToSeconds from '../../utils/millisToSeconds'
import translateTaskError from '../../utils/translateTaskError'
import FleetDetails, { FleetDetail } from '../active-fleet/FleetDetails'
import Image from '../image/Image'
import UnitCard from '../unit-card/UnitCard'
import { getUnitsText, statusColor } from './taskLogText'
import TaskId from './TaskId'
import TaskReport from './TaskReport'

const CARD_SIZE = 120

function TaskLogDetails({ task }: { task: TaskLogEntryType }) {
  const { translate } = useTranslations()
  const { status, details, result } = task
  const { units, requested, researches, alliance } = details

  const isQueueUpdate =
    task.type === 'UPDATE_RESEARCH_QUEUE' || task.type === 'UPDATE_BUILD_UNITS_QUEUE'
  const isQueueEmpty = isQueueUpdate && !units?.length && !researches?.length
  const error = task.errorDetails ?? result.reason

  const data: FleetDetail[] = []
  function addDetail(key: string, value: string | undefined) {
    if (value) {
      data.push({ label: translate(key), value })
    }
  }
  const formatDate = (date: number | null) => (date === null ? undefined : formatTimestamp(date))
  const formatAmount = (amount?: number) =>
    amount === undefined ? undefined : formatNumber(amount, true)

  // While the engine catches up it creates tasks for a second that has already passed.
  const createdAt = Math.min(task.createdAt, task.executeTaskAt ?? task.createdAt)
  addDetail('TASK_LOG_CREATED_AT', formatDate(createdAt))
  addDetail('TASK_LOG_PLANNED_AT', formatDate(task.executeTaskAt))
  addDetail('TASK_LOG_PROCESSED_AT', formatDate(task.processedAt))
  addDetail('TASK_LOG_MISSION', details.fleetType && translate(details.fleetType))
  addDetail('TASK_LOG_CARGO', formatAmount(details.resources))
  addDetail('TASK_LOG_REQUESTED_CARGO', formatAmount(requested?.resources))
  addDetail(
    'TASK_LOG_REQUESTED_UNITS',
    requested?.units && getUnitsText(requested.units, translate)
  )
  addDetail('TRANSPORT_DEPOSIT', formatAmount(details.deposit))
  addDetail('TASK_LOG_DELIVERED', formatAmount(result.delivered))
  addDetail('TASK_LOG_LOOT', formatAmount(result.loot))
  addDetail('TASK_LOG_LEVEL', result.level?.toString())
  addDetail('TASK_LOG_COST', formatAmount(details.resourceCost))
  addDetail('TASK_LOG_REFUND', formatAmount(result.refund))
  addDetail(
    'TASK_LOG_DURATION',
    details.duration === undefined ? undefined : formatTimer(millisToSeconds(details.duration))
  )
  addDetail('TASK_LOG_TARGET', alliance?.target)

  return (
    <Stack sx={{ gap: 1.5 }}>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Chip
          size="small"
          color={statusColor[status]}
          label={translate(`TASK_LOG_STATUS_${status}`)}
        />
        {details.isRecalled && <Chip size="small" label={translate('TASK_LOG_RECALLED')} />}
        {details.isAutomatic && <Chip size="small" label={translate('AUTOMATIC_EXPLORATION')} />}
        <Box sx={{ flexGrow: 1 }} />
        <TaskReport result={result} />
      </Stack>

      {error && (
        <Alert severity={task.errorDetails ? 'error' : 'warning'}>
          {translate('FLEET_ERROR_MESSAGE_REASON', translateTaskError(error, translate))}
        </Alert>
      )}

      <FleetDetails units={units ?? []} details={data} />

      {!!researches?.length && (
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          {researches.map(({ name }, index) => (
            <Stack key={`${name}-${index}`} sx={{ width: CARD_SIZE, gap: 0.5 }}>
              <Image
                src={getImage(name)}
                alt={translate(name)}
                height={`${CARD_SIZE}px`}
                width={`${CARD_SIZE}px`}
                border
              />
              <Typography variant="caption" sx={{ textAlign: 'center' }}>
                {translate(name)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}

      <UnitsSection label="TASK_LOG_LOSSES" units={result.losses} isAvailable={false} />
      <UnitsSection label="TASK_LOG_LANDED" units={result.landed} isAvailable />

      {isQueueEmpty && (
        <Typography variant="body2" color="textSecondary">
          {translate('TASK_LOG_EMPTY_QUEUE')}
        </Typography>
      )}

      <TaskId taskId={task.taskId} />
    </Stack>
  )
}

export default TaskLogDetails

type UnitsSectionProps = { label: string; units?: TaskLogUnitsType[]; isAvailable: boolean }

function UnitsSection({ label, units, isAvailable }: UnitsSectionProps) {
  const { translate } = useTranslations()

  if (!units?.length) {
    return null
  }
  return (
    <Stack component="section" aria-label={translate(label)} sx={{ gap: 1 }}>
      <Typography variant="subtitle2">{translate(label)}</Typography>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        {units.map(({ unit, amount }) => (
          <UnitCard
            key={unit.name}
            unit={unit}
            amount={amount}
            height={CARD_SIZE}
            width={CARD_SIZE}
            isAvailable={isAvailable}
          />
        ))}
      </Stack>
    </Stack>
  )
}
