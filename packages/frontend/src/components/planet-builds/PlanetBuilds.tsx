import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'
import formatTimestamp from '../../utils/formatTimestamp'
import getActiveBuilds from '../../utils/getActiveBuilds'
import getImage from '../../utils/getImage'

// Small images of the units under construction, over the coordinates of a planet card
function PlanetBuilds({ planet }: { planet: PlanetType }) {
  const { translate } = useTranslations()

  return (
    <Stack
      direction="row"
      sx={{
        position: 'absolute',
        bottom: 42,
        left: '50%',
        transform: 'translateX(-50%)',
        gap: 0.5
      }}
    >
      {getActiveBuilds(planet).map(({ taskId, unitName, amount, executeTaskAt }) => (
        <Tooltip
          key={taskId}
          title={translate(
            'PLANETS_BAR_BUILD',
            translate(unitName),
            amount,
            formatTimestamp(executeTaskAt)
          )}
          arrow
        >
          <Paper variant="outlined" sx={{ lineHeight: 0, overflow: 'hidden' }}>
            <Box component="img" src={getImage(unitName)} alt="" sx={{ width: 54, height: 54 }} />
          </Paper>
        </Tooltip>
      ))}
    </Stack>
  )
}

export default PlanetBuilds
