import { Stack, Tooltip, Typography } from '@mui/material'
import ArrowRightAltRoundedIcon from '@mui/icons-material/ArrowRightAltRounded'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import Image from '../image/Image'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'

type Props = {
  fromPlanet: PlanetType
  toPlanet: PlanetType
  isReturning?: boolean
  showCoordinates?: boolean
}

function Endpoint({ planet, showCoordinates }: { planet: PlanetType; showCoordinates: boolean }) {
  const address = formatCoordinatesLabel(planet.coordinates)
  const size = showCoordinates ? '56px' : '36px'
  return (
    <Tooltip arrow title={address}>
      <Stack sx={{ alignItems: 'center', gap: 0.5 }}>
        <Image src={planet.imgUrl} alt={planet.name || address} height={size} width={size} border />
        {showCoordinates && (
          <Stack sx={{ alignItems: 'center', maxWidth: 96 }}>
            {planet.name && (
              <Typography variant="caption" noWrap sx={{ maxWidth: '100%', lineHeight: 1.3 }}>
                {planet.name}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
              {address}
            </Typography>
          </Stack>
        )}
      </Stack>
    </Tooltip>
  )
}

export default function FleetPlanetsLabel({
  fromPlanet,
  toPlanet,
  isReturning = false,
  showCoordinates = false
}: Props) {
  return (
    <Stack
      direction="row"
      sx={{
        gap: showCoordinates ? 2 : 1,
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <Endpoint planet={isReturning ? toPlanet : fromPlanet} showCoordinates={showCoordinates} />
      <ArrowRightAltRoundedIcon
        sx={{ transform: isReturning ? 'scaleX(-1)' : undefined, mb: showCoordinates ? 3 : 0 }}
      />
      <Endpoint planet={isReturning ? fromPlanet : toPlanet} showCoordinates={showCoordinates} />
    </Stack>
  )
}
