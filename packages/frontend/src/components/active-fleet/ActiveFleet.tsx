import FleetPlanetsLabel from './FleetPlanetsLabel'
import { useEffect } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import Accordion from '@mui/material/Accordion'
import Divider from '@mui/material/Divider'
import AccordionSummary from '@mui/material/AccordionSummary'
import AccordionDetails from '@mui/material/AccordionDetails'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'
import GroupIcon from '@mui/icons-material/Group'
import RocketIcon from '@mui/icons-material/Rocket'
import AlarmIcon from '@mui/icons-material/Alarm'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import VisibilityIcon from '@mui/icons-material/Visibility'

import { FleetType, FleetUnitsType } from 'game-api-microservice/src/types/Fleets'

import { useTranslations } from '../../store/TranslationContext'
import formatTimer from '../../utils/formatTimer'
import useCountdown from '../../hooks/useCountdown'
import { usePlayer } from '../../store/PlayerContext'
import waitTaskToFinish from '../../utils/waitTaskToFinish'
import UnitCard from '../unit-card/UnitCard'

type FleetProps = {
  fleet: FleetType
  onFinishFleet?: () => void
}

function ActiveFleet({ fleet, onFinishFleet }: FleetProps) {
  const { translate } = useTranslations()
  const { taskId } = fleet

  const { loadPlayer } = usePlayer()

  const fleetCountdown = useCountdown(fleet.arriveAt)

  useEffect(() => {
    async function updatePlayer() {
      if (fleetCountdown === 0 && taskId) {
        await waitTaskToFinish(taskId)
        await loadPlayer()
        onFinishFleet?.()
      }
    }

    updatePlayer()
  }, [fleetCountdown, loadPlayer, taskId, onFinishFleet])

  // TODO: implement invisible fleets
  const isInvisible = false

  return (
    <Accordion>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack
          direction={'row'}
          sx={{
            gap: 1,
            flexWrap: 'wrap',
            alignItems: 'center',
            flexGrow: 1
          }}
        >
          <RocketLaunchIcon />

          {isInvisible ? (
            <Tooltip title={translate('INVISIBLE_FLEET_ACTIVATED_TOOLTIP')} arrow>
              <VisibilityOffIcon fontSize="small" color="success" />
            </Tooltip>
          ) : (
            <Tooltip title={translate('INVISIBLE_FLEET_NOT_ACTIVATED_TOOLTIP')} arrow>
              <VisibilityIcon fontSize="small" color="disabled" />
            </Tooltip>
          )}

          <FleetTypeLabel fleetType={fleet.fleetType} />

          <AmountOfUnitsLabel fleetUnits={fleet.units} />

          {fleet.resources > 0 && (
            <Typography variant="caption">
              {translate('NAV_BAR_RESOURCES')} {fleet.resources}
            </Typography>
          )}

          <FleetPlanetsLabel
            fromPlanet={fleet.fromPlanet}
            toPlanet={fleet.toPlanet}
            isReturning={fleet.isReturning}
          />

          <Paper variant="outlined">
            <Stack
              direction={'row'}
              sx={{
                alignItems: 'center',
                gap: 0.5,
                padding: 0.5,
                paddingRight: 1
              }}
            >
              <AlarmIcon fontSize="small" />
              <Typography
                variant="body1"
                sx={{
                  fontSize: 12,
                  textAlign: 'center'
                }}
              >
                {formatTimer(fleetCountdown)}
                {/* TODO: tooltip {formatTimestamp(fleet.travel?.arriveAt || 0)} */}
              </Typography>
            </Stack>
          </Paper>
        </Stack>
      </AccordionSummary>

      <Divider />

      <AccordionDetails>
        {/* TODO: implement fleet details */}
        <Stack
          direction={'row'}
          sx={{
            gap: 1,
            flexWrap: 'wrap'
          }}
        >
          {fleet.units.map(({ unit, amount }) => (
            <UnitCard
              key={unit.name}
              unit={unit}
              amount={amount}
              height={140}
              width={140}
              isAvailable
            />
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

export default ActiveFleet

function FleetTypeLabel({ fleetType = '' }: { fleetType?: string }) {
  const { translate } = useTranslations()

  return (
    <Paper variant="outlined">
      <Typography
        variant="body1"
        sx={{
          fontSize: 12,
          textAlign: 'center',
          padding: 0.5
        }}
      >
        {translate(fleetType)}
      </Typography>
    </Paper>
  )
}

function AmountOfUnitsLabel({ fleetUnits }: { fleetUnits: FleetUnitsType[] }) {
  const spaceships = fleetUnits.reduce((troops, { unit, amount }) => {
    if (unit.type === 'SPACESHIP') {
      return troops + amount
    }

    return troops
  }, 0)

  const troops = fleetUnits.reduce((troops, { unit, amount }) => {
    if (unit.type === 'TROOP') {
      return troops + amount
    }

    return troops
  }, 0)

  return (
    <Paper variant="outlined">
      <Stack
        direction={'row'}
        sx={{
          alignItems: 'center',
          gap: 1,
          padding: 0.5,
          paddingRight: 1
        }}
      >
        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            gap: 0.5
          }}
        >
          <RocketIcon fontSize="small" />
          <Typography
            variant="body1"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {spaceships}
          </Typography>
        </Stack>

        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            gap: 0.5
          }}
        >
          <GroupIcon fontSize="small" />
          <Typography
            variant="body1"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {troops}
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  )
}
