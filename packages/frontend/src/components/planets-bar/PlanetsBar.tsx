import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { HEADER_HEIGHT } from '../../constants'
import useBuildsRefresh from '../../hooks/useBuildsRefresh'
import { usePlayer } from '../../store/PlayerContext'
import { usePlayerResources } from '../../store/PlayerResourcesContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatNumber from '../../utils/formatNumber'
import AbandonPlanetButton from '../abandon-planet/AbandonPlanetButton'
import AbandonPlanetDialog from '../abandon-planet/AbandonPlanetDialog'
import PlanetBuilds from '../planet-builds/PlanetBuilds'
import PlanetCard from '../planet-card/PlanetCard'

// Planets of the player, to choose the selected one. It is a column on the right of the screen, or a
// row over the page if the screen is narrow.
function PlanetsBar() {
  const { translate } = useTranslations()
  const { player, selectedPlanet, selectPlanet, loadPlayer } = usePlayer()
  const { resources } = usePlayerResources()
  // Kept here, so the dialog can explain an error after the planet leaves the list.
  const [planetToAbandon, setPlanetToAbandon] = useState<PlanetType>()

  // the principal planet is the first one
  const planets = [...(player?.planets.colonies ?? [])].sort(
    (a, b) => Number(b.isPrincipal) - Number(a.isPrincipal)
  )

  const selectedAddress = selectedPlanet && formatCoordinatesLabel(selectedPlanet.coordinates)

  // BuildUnitsProvider already refreshes the builds of the selected planet
  useBuildsRefresh(
    planets.filter((planet) => formatCoordinatesLabel(planet.coordinates) !== selectedAddress),
    loadPlayer
  )

  return (
    <Stack
      component="section"
      aria-label={translate('NAV_BAR_PLANETS')}
      sx={{
        flexDirection: { xs: 'row', lg: 'column' },
        flexShrink: 0,
        gap: 1,
        padding: 1,
        paddingLeft: { lg: 0 },
        overflowX: { xs: 'auto', lg: 'hidden' },
        overflowY: { lg: 'auto' },
        scrollbarWidth: 'thin',
        // it stays in the screen while the page scrolls, and has its own scroll
        position: { lg: 'sticky' },
        top: HEADER_HEIGHT,
        maxHeight: { lg: `calc(100vh - ${HEADER_HEIGHT})` }
      }}
    >
      {!selectedPlanet && (
        <Skeleton variant="rounded" height={'200px'} width={'200px'} sx={{ flexShrink: 0 }} />
      )}

      {planets.map((planet) => {
        const address = formatCoordinatesLabel(planet.coordinates)
        const isSelected = address === selectedAddress
        const balance = resources[address]

        return (
          <Box key={address} sx={{ position: 'relative', flexShrink: 0 }}>
            <ButtonBase
              component="div"
              aria-label={translate('PLANETS_BAR_SELECT', translate(planet.name), address)}
              aria-pressed={isSelected}
              onClick={() => selectPlanet(address)}
              sx={{
                display: 'block',
                borderRadius: 1,
                // over the image of the planet
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 1,
                  border: isSelected ? '3px solid' : 'none',
                  borderColor: 'primary.main',
                  pointerEvents: 'none'
                },
                '&:focus-visible::after': { border: '3px dashed' }
              }}
            >
              <PlanetCard planet={planet}>
                <PlanetBuilds planet={planet} />
                {balance !== undefined && (
                  <Box sx={{ position: 'absolute', right: 0, bottom: 0, padding: 1 }}>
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
                          sx={{ fontSize: 12, fontWeight: 500, padding: 0.5 }}
                        >
                          {formatNumber(balance)}
                        </Typography>
                      </Tooltip>
                    </Paper>
                  </Box>
                )}
              </PlanetCard>
            </ButtonBase>

            {/* out of the other button */}
            <Box sx={{ position: 'absolute', top: 0, right: 0 }}>
              <AbandonPlanetButton planet={planet} onClick={() => setPlanetToAbandon(planet)} />
            </Box>
          </Box>
        )
      })}

      {planetToAbandon && (
        <AbandonPlanetDialog
          planet={planetToAbandon}
          onClose={() => setPlanetToAbandon(undefined)}
        />
      )}
    </Stack>
  )
}

export default PlanetsBar
