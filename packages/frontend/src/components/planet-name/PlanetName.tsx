import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import StarsIcon from '@mui/icons-material/Stars'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { useTranslations } from '../../store/TranslationContext'

type PlanetNameProps = {
  planet: Pick<PlanetType, 'name' | 'description' | 'isSpecial'>
}

// The special planets have the star of the heroes and their description on hover.
function PlanetName({ planet }: PlanetNameProps) {
  const { translate } = useTranslations()

  return (
    <Tooltip title={planet.description ? translate(planet.description) : ''} arrow>
      <Stack
        direction={'row'}
        sx={{
          gap: 0.5,
          padding: 0.4,
          paddingLeft: 0.8,
          paddingRight: 0.8,
          alignItems: 'center'
        }}
      >
        {planet.isSpecial && (
          <StarsIcon
            fontSize="small"
            color="info"
            titleAccess={translate('EXPLORATION_REPORT_SPECIAL_PLANET')}
          />
        )}
        <Typography
          variant="body1"
          sx={{
            fontSize: 12,
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {translate(planet.name)}
        </Typography>
      </Stack>
    </Tooltip>
  )
}

export default PlanetName
