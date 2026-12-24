import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Skeleton from '@mui/material/Skeleton'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import { green } from '@mui/material/colors'

import AbandonPlanet from '../abandon-planet/AbandonPlanet'
import Image from '../image/Image'
import formatNumber from '../../utils/formatNumber'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import { usePlayerResources } from '../../store/PlayerResourcesContext'

function GamePlanetSection() {
  const { translate } = useTranslations()
  const { selectedPlanet, isPlayerLoading } = usePlayer()
  const { resources } = usePlayerResources()

  const balance = selectedPlanet
    ? resources[formatCoordinatesLabel(selectedPlanet.coordinates)]
    : undefined
  const isLoading = isPlayerLoading || !selectedPlanet

  return (
    <Paper variant="outlined" sx={{ position: 'relative' }}>
      <Stack
        sx={{
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        {isLoading ? (
          <Skeleton variant="rounded" height={'200px'} width={'200px'} />
        ) : (
          <Image
            src={selectedPlanet.imgUrl}
            alt="player planet image"
            height={'200px'}
            width={'200px'}
            border
          />
        )}

        {/* planet name */}
        <Box
          sx={{
            position: 'absolute',
            top: 20,
            maxWidth: '164px',
            transform: 'translate(0, -50%)'
          }}
        >
          {isLoading ? (
            <Box>
              <Skeleton variant="rounded" width={'120px'} />
            </Box>
          ) : (
            <Paper variant="outlined">
              <Typography
                variant="body1"
                sx={{
                  fontSize: 12,
                  fontWeight: 500,
                  padding: 0.4,
                  paddingLeft: 0.8,
                  paddingRight: 0.8,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {/* TODO: implement change planet name endpoint */}
                {selectedPlanet.name}
              </Typography>
            </Paper>
          )}
        </Box>

        {/* the principal planet cannot be abandoned */}
        {!isLoading && !selectedPlanet.isPrincipal && (
          <Box sx={{ position: 'absolute', top: 0, right: 0 }}>
            <AbandonPlanet
              key={formatCoordinatesLabel(selectedPlanet.coordinates)}
              planet={selectedPlanet}
            />
          </Box>
        )}

        <Box
          sx={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            padding: 1
          }}
        >
          <Stack
            spacing={0.5}
            sx={{
              alignItems: 'center'
            }}
          >
            {isLoading || balance === undefined ? (
              <Box>
                <Skeleton variant="rounded" width={42} />
              </Box>
            ) : (
              <Paper variant="outlined">
                <Tooltip
                  title={translate(
                    'GAME_PLAYER_PLANET_RESOURCES_TOOLTIP',
                    formatNumber(balance, true)
                  )}
                  arrow
                >
                  <Typography
                    variant="body1"
                    color={green[600]}
                    sx={{
                      fontSize: 12,
                      fontWeight: 500,
                      padding: 0.4
                    }}
                  >
                    {formatNumber(balance)}
                  </Typography>
                </Tooltip>
              </Paper>
            )}
          </Stack>
        </Box>

        <Box
          sx={{
            position: 'absolute',
            bottom: 0,
            padding: 1
          }}
        >
          {isLoading ? (
            <Box>
              <Skeleton variant="rounded" width={72} />
            </Box>
          ) : (
            <Paper variant="outlined">
              <Tooltip title={translate('GAME_PLAYER_PLANET_COORDINATES_TOOLTIP')} arrow>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: 12,
                    fontWeight: 500,
                    padding: 0.4,
                    paddingLeft: 0.8,
                    paddingRight: 0.8
                  }}
                >
                  {formatCoordinatesLabel(selectedPlanet.coordinates)}
                </Typography>
              </Tooltip>
            </Paper>
          )}
        </Box>

        <Box
          sx={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            padding: 1
          }}
        >
          {isLoading ? (
            <Box>
              <Skeleton variant="rounded" width={32} />
            </Box>
          ) : (
            <Paper variant="outlined">
              <Tooltip
                title={translate(
                  'GAME_PLAYER_PLANET_RESOURCE_QUALITY_TOOLTIP',
                  selectedPlanet.resourceQuality || 0
                )}
                arrow
              >
                <Typography
                  variant="body1"
                  color={green[600]}
                  sx={{
                    fontSize: 12,
                    fontWeight: 500,
                    padding: 0.4
                  }}
                >
                  {selectedPlanet.resourceQuality}%
                </Typography>
              </Tooltip>
            </Paper>
          )}
        </Box>
      </Stack>
    </Paper>
  )
}

export default GamePlanetSection
