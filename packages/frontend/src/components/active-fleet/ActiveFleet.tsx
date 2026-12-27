import { useEffect } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Accordion from '@mui/material/Accordion'
import AccordionSummary from '@mui/material/AccordionSummary'
import AccordionDetails from '@mui/material/AccordionDetails'
import Divider from '@mui/material/Divider'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded'
import Tooltip from '@mui/material/Tooltip'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'

import { FleetType } from 'game-api-microservice/src/types/Fleets'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import useCountdown from '../../hooks/useCountdown'
import waitTaskToFinish from '../../utils/waitTaskToFinish'
import formatTimestamp from '../../utils/formatTimestamp'
import formatNumber from '../../utils/formatNumber'
import FleetPlanetsLabel from './FleetPlanetsLabel'
import FleetSummaryLayout from './FleetSummaryLayout'
import { compactDetailsSx, compactSummarySx } from './compactAccordionSx'
import FleetCountdown from './FleetCountdown'
import FleetDetails, { FleetDetail } from './FleetDetails'
import { AmountOfUnitsLabel, FleetTypeLabel } from './FleetLabels'
import RecallFleet from './RecallFleet'
import StopExploration from './StopExploration'

type FleetProps = {
  fleet: FleetType
  // reloads the player once the arrival has been settled
  onFinishFleet: () => void
  onError: (message: string) => void
}

// A flight of the player: route, countdown and, when expanded, its units and cargo.
function ActiveFleet({ fleet, onFinishFleet, onError }: FleetProps) {
  const { translate } = useTranslations()
  const { player } = usePlayer()
  const { taskId } = fleet

  const fleetCountdown = useCountdown(fleet.arriveAt)

  useEffect(() => {
    async function updatePlayer() {
      if (fleetCountdown === 0 && taskId) {
        await waitTaskToFinish(taskId)
        onFinishFleet()
      }
    }

    updatePlayer()
  }, [fleetCountdown, taskId, onFinishFleet])

  const details: FleetDetail[] = [
    { label: translate('FLEET_DEPARTED_AT'), value: formatTimestamp(fleet.startedAt) },
    { label: translate('FLEET_ARRIVES_AT'), value: formatTimestamp(fleet.arriveAt) },
    { label: translate('NAV_BAR_RESOURCES'), value: formatNumber(fleet.resources, true) }
  ]
  if (fleet.fleetType === 'TRANSPORT_FLEET_TYPE' && !fleet.isReturning && fleet.deposit) {
    details.push({
      label: translate('TRANSPORT_DEPOSIT'),
      value: formatNumber(fleet.deposit, true)
    })
  }

  // Returns and local missions cannot be recalled.
  const isLocalMission = isPlanetCoordinates(fleet.fromPlanet, fleet.toPlanet.coordinates)
  const canBeRecalled = !fleet.isReturning && !isLocalMission && fleetCountdown > 0

  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 0.5 }}>
      <Accordion disableGutters sx={{ flexGrow: 1, minWidth: 0 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={compactSummarySx}>
          <FleetSummaryLayout
            labels={
              <>
                <RocketLaunchIcon />
                <FleetTypeLabel fleetType={fleet.fleetType} />
                {fleet.isAutomatic && (
                  <Tooltip title={translate('AUTOMATIC_EXPLORATION')} arrow>
                    <AutorenewRoundedIcon
                      fontSize="small"
                      color="primary"
                      titleAccess={translate('AUTOMATIC_EXPLORATION')}
                    />
                  </Tooltip>
                )}
              </>
            }
            units={<AmountOfUnitsLabel fleetUnits={fleet.units} />}
            route={
              <FleetPlanetsLabel
                fromPlanet={fleet.fromPlanet}
                toPlanet={fleet.toPlanet}
                isReturning={fleet.isReturning}
              />
            }
            countdown={
              <FleetCountdown
                countdown={fleetCountdown}
                tooltip={translate('FLEET_ARRIVAL_TOOLTIP', formatTimestamp(fleet.arriveAt))}
              />
            }
          />
        </AccordionSummary>

        <Divider />

        <AccordionDetails sx={compactDetailsSx}>
          <FleetDetails units={fleet.units} player={player} details={details} />
        </AccordionDetails>
      </Accordion>
      {/* Outside the summary, which is a button. Every flight keeps the space to align the list. */}
      <Box sx={{ width: 30, flexShrink: 0, paddingTop: fleet.isAutomatic ? 0.5 : 2 }}>
        {canBeRecalled && <RecallFleet fleet={fleet} />}
        {fleet.isAutomatic && fleetCountdown > 0 && (
          <StopExploration fleet={fleet} onError={onError} />
        )}
      </Box>
    </Stack>
  )
}

export default ActiveFleet
