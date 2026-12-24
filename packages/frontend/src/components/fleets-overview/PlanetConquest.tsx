import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'

import { ConquestInSightType } from 'game-api-microservice/src/types/Fleets'

import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import ConquestCountdown from '../conquest/ConquestCountdown'

type PlanetConquestProps = {
  conquest: ConquestInSightType
  onEnd: () => void
}

// The planet has no name if the player has not explored it (an ally of its owner).
function PlanetConquest({ conquest, onEnd }: PlanetConquestProps) {
  const { name, coordinates } = conquest.planet
  return (
    <Paper variant="outlined" sx={{ padding: 0.5 }}>
      <Typography variant="body2" sx={{ paddingLeft: 0.5 }}>
        {[name, formatCoordinatesLabel(coordinates)].filter(Boolean).join(' · ')}
      </Typography>
      <ConquestCountdown conquest={conquest} onEnd={onEnd} />
    </Paper>
  )
}

export default PlanetConquest
