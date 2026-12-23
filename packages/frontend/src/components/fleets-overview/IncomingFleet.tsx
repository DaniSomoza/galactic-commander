import { useEffect } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionSummary from '@mui/material/AccordionSummary'
import AccordionDetails from '@mui/material/AccordionDetails'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'

import { IncomingFleetType } from 'game-api-microservice/src/types/Fleets'

import { useTranslations } from '../../store/TranslationContext'
import useCountdown from '../../hooks/useCountdown'
import formatTimestamp from '../../utils/formatTimestamp'
import formatNumber from '../../utils/formatNumber'
import FleetPlanetsLabel from '../active-fleet/FleetPlanetsLabel'
import FleetSummaryLayout from '../active-fleet/FleetSummaryLayout'
import FleetCountdown from '../active-fleet/FleetCountdown'
import FleetDetails, { FleetDetail } from '../active-fleet/FleetDetails'
import { AmountOfUnitsLabel, FleetTypeLabel } from '../active-fleet/FleetLabels'

type IncomingFleetProps = {
  fleet: IncomingFleetType
  onArrive: () => void
}

// A fleet of another player heading to a planet of the player or where it has units.
// The API already removes what the player cannot see (the cargo of non-allies, hidden units).
function IncomingFleet({ fleet, onArrive }: IncomingFleetProps) {
  const { translate } = useTranslations()
  const countdown = useCountdown(fleet.arriveAt)

  useEffect(() => {
    if (countdown === 0) {
      onArrive()
    }
  }, [countdown, onArrive])

  const sender = fleet.allianceName ? `${fleet.username} [${fleet.allianceName}]` : fleet.username

  const details: FleetDetail[] = [
    { label: translate('FLEET_SENDER'), value: sender },
    { label: translate('FLEET_DEPARTED_AT'), value: formatTimestamp(fleet.startedAt) },
    { label: translate('FLEET_ARRIVES_AT'), value: formatTimestamp(fleet.arriveAt) }
  ]
  if (fleet.resources !== undefined) {
    details.push({
      label: translate('NAV_BAR_RESOURCES'),
      value: formatNumber(fleet.resources, true)
    })
  }

  return (
    <Accordion disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <FleetSummaryLayout
          labels={
            <>
              <Chip
                size="small"
                variant="outlined"
                color={fleet.isAllied ? 'success' : 'error'}
                label={`${translate(fleet.isAllied ? 'FLEET_ALLIED' : 'FLEET_HOSTILE')} · ${sender}`}
              />
              <FleetTypeLabel fleetType={fleet.fleetType} />
              {fleet.isReturning && <FleetTypeLabel fleetType="FLEET_RETURNING" />}
              <AmountOfUnitsLabel fleetUnits={fleet.units} />
            </>
          }
          route={
            <FleetPlanetsLabel
              fromPlanet={fleet.fromPlanet}
              toPlanet={fleet.toPlanet}
              showCoordinates
            />
          }
          countdown={<FleetCountdown countdown={countdown} arriveAt={fleet.arriveAt} />}
        />
      </AccordionSummary>

      <Divider />

      <AccordionDetails>
        <FleetDetails units={fleet.units} invisibleUnits={fleet.invisibleUnits} details={details} />
      </AccordionDetails>
    </Accordion>
  )
}

export default IncomingFleet
