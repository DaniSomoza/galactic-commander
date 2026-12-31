import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import { green, orange } from '@mui/material/colors'

import { PlanetType } from 'game-api-microservice/src/types/Planet'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import Image from '../image/Image'
import PlanetName from '../planet-name/PlanetName'
import { useTranslations } from '../../store/TranslationContext'

type PlanetCardProps = {
  disableBorder?: boolean
  planet: PlanetType
  height?: number
  width?: number
  children?: ReactNode
}

const UNEXPLORED_PLANET_NAME = { name: '??????', description: 'FLEET_UNKNOWN', isSpecial: false }

function PlanetCard({ disableBorder = false, planet, children }: PlanetCardProps) {
  const { translate } = useTranslations()

  const planetLabel = formatCoordinatesLabel(planet.coordinates)

  return (
    <Box key={planetLabel} sx={{ position: 'relative' }}>
      <Paper variant={disableBorder ? 'elevation' : 'outlined'}>
        <Stack
          sx={{
            justifyContent: 'center',
            alignItems: 'center'
          }}
        >
          <Image
            src={planet.imgUrl}
            alt={translate(planet.name || 'FLEET_UNKNOWN')}
            height={'200px'}
            width={'200px'}
            border={!disableBorder}
            disabled={!planet.isExplored}
          />

          {/* Planet name */}
          <Box
            sx={{
              position: 'absolute',
              top: 20,
              maxWidth: 200,
              transform: 'translate(0, -50%)'
            }}
          >
            <Paper variant="outlined">
              <PlanetName planet={planet.isExplored ? planet : UNEXPLORED_PLANET_NAME} />
            </Paper>
          </Box>

          {/* Planet resource quality */}
          {planet.isExplored && (
            <Box
              sx={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                padding: 1
              }}
            >
              <Paper variant="outlined">
                <Tooltip
                  title={translate(
                    'GAME_PLAYER_PLANET_RESOURCE_QUALITY_TOOLTIP',
                    planet.resourceQuality || 0
                  )}
                  arrow
                >
                  <Typography
                    variant="body1"
                    color={planet.resourceQuality > 50 ? green[600] : orange[600]}
                    sx={{
                      fontSize: 12,
                      fontWeight: 500,
                      padding: 0.5
                    }}
                  >
                    {planet.resourceQuality}%
                  </Typography>
                </Tooltip>
              </Paper>
            </Box>
          )}

          {/* Planet Coordinates label */}
          <Box
            sx={{
              position: 'absolute',
              bottom: 0,
              left: '50%',
              padding: 1,
              transform: 'translateX(-50%)'
            }}
          >
            <Paper variant="outlined">
              <Tooltip title={translate('GAME_PLAYER_PLANET_COORDINATES_TOOLTIP')} arrow>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: 12,
                    fontWeight: 500,
                    padding: 0.5,
                    paddingLeft: 0.8,
                    paddingRight: 0.8
                  }}
                >
                  {planetLabel}
                </Typography>
              </Tooltip>
            </Paper>
          </Box>

          {children}
        </Stack>
      </Paper>
    </Box>
  )
}

export default PlanetCard
