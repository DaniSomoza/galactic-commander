import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Alert from '@mui/material/Alert'

import { FleetErrorMessageDataType } from 'game-api-microservice/src/types/Message'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatTimestamp from '../../utils/formatTimestamp'
import translateFleetError from '../../utils/translateFleetError'

type FleetErrorMessageProps = {
  fleetError: FleetErrorMessageDataType
}

function FleetErrorMessage({ fleetError }: FleetErrorMessageProps) {
  const { translate } = useTranslations()

  const { fleetType, fromPlanetCoordinates, toPlanetCoordinates, units, failedAt, errorDetails } =
    fleetError

  const unknownCoordinates = '?'
  const destination = toPlanetCoordinates
    ? formatCoordinatesLabel(toPlanetCoordinates)
    : unknownCoordinates

  return (
    <Stack
      data-testid="fleet-error-message"
      sx={{
        gap: 2
      }}
    >
      <Typography variant="h6" component="h2">
        {fleetType === 'COLONIZE_FLEET_TYPE'
          ? translate('COLONIZE_FAILED', destination)
          : translate('FLEET_ERROR_MESSAGE_TITLE', translate(fleetType), destination)}
      </Typography>

      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary'
        }}
      >
        {translate(
          'FLEET_ERROR_MESSAGE_SUBTITLE',
          formatTimestamp(failedAt),
          fromPlanetCoordinates ? formatCoordinatesLabel(fromPlanetCoordinates) : unknownCoordinates
        )}
      </Typography>

      <Alert severity="error">
        {translate('FLEET_ERROR_MESSAGE_REASON', translateFleetError(errorDetails, translate))}
      </Alert>

      <Stack
        sx={{
          gap: 0.5
        }}
      >
        <Typography variant="subtitle2">{translate('FLEET_ERROR_MESSAGE_UNITS')}</Typography>
        {units.map(({ unitName, amount }) => (
          <Typography key={unitName} variant="body2">
            {amount} x {translate(unitName)}
          </Typography>
        ))}
      </Stack>
    </Stack>
  )
}

export default FleetErrorMessage
