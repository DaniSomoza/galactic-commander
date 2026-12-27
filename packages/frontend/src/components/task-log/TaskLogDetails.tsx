import Alert from '@mui/material/Alert'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { TaskLogEntryType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import formatTimer from '../../utils/formatTimer'
import formatTimestamp from '../../utils/formatTimestamp'
import getImage from '../../utils/getImage'
import millisToSeconds from '../../utils/millisToSeconds'
import translateTaskError from '../../utils/translateTaskError'
import FleetDetails, { FleetDetail } from '../active-fleet/FleetDetails'
import FleetPlanetImage from '../active-fleet/FleetPlanetImage'
import FleetPlanetsLabel from '../active-fleet/FleetPlanetsLabel'
import Image from '../image/Image'
import { getTaskTitle, statusColor } from './taskLogText'

const PLANET_SIZE = 90
const RESEARCH_SIZE = 120

function TaskLogDetails({ task }: { task: TaskLogEntryType }) {
  const { translate } = useTranslations()
  const { status, details } = task
  const { planet, fromPlanet, toPlanet, units, researches, alliance } = details

  const isQueueUpdate =
    task.type === 'UPDATE_RESEARCH_QUEUE' || task.type === 'UPDATE_BUILD_UNITS_QUEUE'
  const isQueueEmpty = isQueueUpdate && !units?.length && !researches?.length

  const data: FleetDetail[] = []
  function addDetail(key: string, value: string | undefined) {
    if (value) {
      data.push({ label: translate(key), value })
    }
  }
  const formatDate = (date: number | null) => (date === null ? undefined : formatTimestamp(date))
  const formatAmount = (amount?: number) =>
    amount === undefined ? undefined : formatNumber(amount, true)

  // An immediate order runs when it is created. The engine clock can be a second behind.
  if (task.executeTaskAt !== null || task.processedAt === null) {
    addDetail('TASK_LOG_CREATED_AT', formatDate(task.createdAt))
  }
  addDetail('TASK_LOG_PLANNED_AT', formatDate(task.executeTaskAt))
  addDetail('TASK_LOG_PROCESSED_AT', formatDate(task.processedAt))
  addDetail('TASK_LOG_MISSION', details.fleetType && translate(details.fleetType))
  addDetail('TASK_LOG_CARGO', formatAmount(details.resources))
  addDetail('TRANSPORT_DEPOSIT', formatAmount(details.deposit))
  addDetail('TASK_LOG_COST', formatAmount(details.resourceCost))
  addDetail(
    'TASK_LOG_DURATION',
    details.duration === undefined ? undefined : formatTimer(millisToSeconds(details.duration))
  )
  addDetail('TASK_LOG_TARGET', alliance?.target)

  return (
    <Stack sx={{ gap: 2 }}>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="h6" component="h2" sx={{ flexGrow: 1 }}>
          {getTaskTitle(task, translate)}
        </Typography>
        {details.isRecalled && <Chip size="small" label={translate('TASK_LOG_RECALLED')} />}
        {details.isAutomatic && <Chip size="small" label={translate('AUTOMATIC_EXPLORATION')} />}
        <Chip
          size="small"
          color={statusColor[status]}
          label={translate(`TASK_LOG_STATUS_${status}`)}
        />
      </Stack>

      {task.errorDetails && (
        <Alert severity="error">
          {translate(
            'FLEET_ERROR_MESSAGE_REASON',
            translateTaskError(task.errorDetails, translate)
          )}
        </Alert>
      )}

      {fromPlanet && toPlanet && (
        <FleetPlanetsLabel
          fromPlanet={fromPlanet}
          toPlanet={toPlanet}
          isReturning={details.isReturning}
          size={PLANET_SIZE}
        />
      )}
      {planet && (
        <Stack sx={{ alignItems: 'center' }}>
          <FleetPlanetImage planet={planet} size={PLANET_SIZE} />
        </Stack>
      )}

      <FleetDetails units={units ?? []} details={data} />

      {!!researches?.length && (
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          {researches.map(({ name }, index) => (
            <Stack key={`${name}-${index}`} sx={{ width: RESEARCH_SIZE, gap: 0.5 }}>
              <Image
                src={getImage(name)}
                alt={translate(name)}
                height={`${RESEARCH_SIZE}px`}
                width={`${RESEARCH_SIZE}px`}
                border
              />
              <Typography variant="caption" sx={{ textAlign: 'center' }}>
                {translate(name)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}

      {isQueueEmpty && (
        <Typography variant="body2" color="textSecondary">
          {translate('TASK_LOG_EMPTY_QUEUE')}
        </Typography>
      )}
    </Stack>
  )
}

export default TaskLogDetails
