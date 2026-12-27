import Stack from '@mui/material/Stack'
import ArrowRightAltRoundedIcon from '@mui/icons-material/ArrowRightAltRounded'
import FleetPlanetImage, { FleetPlanetImageProps } from './FleetPlanetImage'

type Props = {
  fromPlanet: FleetPlanetImageProps['planet']
  toPlanet: FleetPlanetImageProps['planet']
  // a return is shown from home to the target, with the arrow pointing back home
  isReturning?: boolean
  size?: number
}

export default function FleetPlanetsLabel({
  fromPlanet,
  toPlanet,
  isReturning = false,
  size
}: Props) {
  return (
    <Stack
      direction="row"
      sx={{
        gap: 1,
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <FleetPlanetImage planet={isReturning ? toPlanet : fromPlanet} size={size} />
      <ArrowRightAltRoundedIcon sx={{ transform: isReturning ? 'scaleX(-1)' : undefined }} />
      <FleetPlanetImage planet={isReturning ? fromPlanet : toPlanet} size={size} />
    </Stack>
  )
}
