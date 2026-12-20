import { Stack, TextField } from '@mui/material'
import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import { useTranslations } from '../../store/TranslationContext'
import { COORDINATE_KEYS, COORDINATE_LABELS, MAX_COORDINATES } from '../../utils/fleetCoordinates'

type Props = {
  coordinates: PlanetCoordinatesType
  onChange: (coordinates: PlanetCoordinatesType) => void
  disabled?: boolean
}
export default function FleetCoordinates({ coordinates, onChange, disabled }: Props) {
  const { translate } = useTranslations()
  return (
    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
      {COORDINATE_KEYS.map((key) => (
        <TextField
          key={key}
          sx={{ width: 92, '& input': { textAlign: 'center' } }}
          disabled={disabled}
          label={translate(COORDINATE_LABELS[key])}
          type="number"
          size="small"
          value={coordinates[key] || ''}
          onChange={(event) => onChange({ ...coordinates, [key]: Number(event.target.value) })}
          slotProps={{ htmlInput: { min: 1, max: MAX_COORDINATES[key] } }}
        />
      ))}
    </Stack>
  )
}
