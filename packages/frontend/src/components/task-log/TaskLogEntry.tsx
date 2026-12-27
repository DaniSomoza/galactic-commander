import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CancelIcon from '@mui/icons-material/Cancel'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import ScheduleIcon from '@mui/icons-material/Schedule'

import { TaskLogEntryType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'
import formatTimestamp from '../../utils/formatTimestamp'
import getImage from '../../utils/getImage'
import { compactDetailsSx, compactSummarySx } from '../active-fleet/compactAccordionSx'
import { AmountOfUnitsLabel } from '../active-fleet/FleetLabels'
import FleetPlanetImage from '../active-fleet/FleetPlanetImage'
import FleetPlanetsLabel from '../active-fleet/FleetPlanetsLabel'
import FleetSummaryLayout from '../active-fleet/FleetSummaryLayout'
import Image from '../image/Image'
import TaskLogDetails from './TaskLogDetails'
import TaskOutcome from './TaskOutcome'
import { getTaskSubject, getTaskTitle, statusColor } from './taskLogText'

const statusIcon = {
  PROCESSED: CheckCircleIcon,
  ERROR: CancelIcon,
  CANCELLED: RemoveCircleIcon,
  PENDING: ScheduleIcon
}

// A task of the log, as a row of the fleets list: click it to see its details.
function TaskLogEntry({ task }: { task: TaskLogEntryType }) {
  const { translate } = useTranslations()
  const { status, details } = task

  const StatusIcon = statusIcon[status]
  const date = task.processedAt ?? task.executeTaskAt

  return (
    <Accordion disableGutters slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={compactSummarySx}>
        <FleetSummaryLayout
          labels={
            <>
              <StatusIcon
                color={statusColor[status]}
                titleAccess={translate(`TASK_LOG_STATUS_${status}`)}
              />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2">{getTaskTitle(task, translate)}</Typography>
                <Typography variant="caption" color="textSecondary" component="p" noWrap>
                  {getTaskSubject(task, translate)}
                </Typography>
              </Box>
            </>
          }
          units={
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
              <TaskOutcome result={task.result} />
              {details.fleetType && <AmountOfUnitsLabel fleetUnits={details.units ?? []} />}
            </Stack>
          }
          route={<TaskImages details={details} />}
          countdown={
            <Typography
              variant="caption"
              sx={{ width: 74, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
            >
              {date ? formatTimestamp(date) : translate('TASK_LOG_AS_SOON_AS_POSSIBLE')}
            </Typography>
          }
        />
      </AccordionSummary>

      <Divider />

      <AccordionDetails sx={compactDetailsSx}>
        <TaskLogDetails task={task} />
      </AccordionDetails>
    </Accordion>
  )
}

export default TaskLogEntry

const IMAGE_SIZE = 52

function TaskImages({ details }: Pick<TaskLogEntryType, 'details'>) {
  const { translate } = useTranslations()
  const { fromPlanet, toPlanet, isReturning, planet, units, researches } = details

  if (fromPlanet && toPlanet) {
    return (
      <FleetPlanetsLabel fromPlanet={fromPlanet} toPlanet={toPlanet} isReturning={isReturning} />
    )
  }
  const content = units?.[0]?.unit ?? researches?.[0]
  return (
    <Stack direction="row" sx={{ gap: 1 }}>
      {content && (
        <Image
          src={getImage(content.name)}
          alt={translate(content.name)}
          height={`${IMAGE_SIZE}px`}
          width={`${IMAGE_SIZE}px`}
          border
        />
      )}
      {planet && <FleetPlanetImage planet={planet} />}
    </Stack>
  )
}
