import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import type { PlanetType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import fitFontSize from '../../utils/fitFontSize'
import Image from '../image/Image'

const DEFAULT_SIZE = 52

export type FleetPlanetImageProps = {
  planet: Pick<PlanetType, 'name' | 'imgUrl' | 'coordinates'>
  size?: number
}

// A planet of a fleet: its image with the coordinates inside and its name on hover.
function FleetPlanetImage({ planet, size = DEFAULT_SIZE }: FleetPlanetImageProps) {
  const { translate } = useTranslations()
  const address = formatCoordinatesLabel(planet.coordinates)
  const name = translate(planet.name || 'FLEET_UNKNOWN')

  return (
    <Tooltip title={name} arrow>
      <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <Image src={planet.imgUrl} alt={name} height={`${size}px`} width={`${size}px`} border />
        <Paper
          variant="outlined"
          sx={{
            position: 'absolute',
            left: 2,
            right: 2,
            bottom: 2,
            textAlign: 'center'
          }}
        >
          <Typography
            sx={{
              fontSize: fitFontSize(address, size - 10),
              lineHeight: 1.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {address}
          </Typography>
        </Paper>
      </Box>
    </Tooltip>
  )
}

export default FleetPlanetImage
