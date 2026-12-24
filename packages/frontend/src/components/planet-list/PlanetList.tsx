import { useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'

import { PlanetOwnerType, PlanetType } from 'game-api-microservice/src/types/Planet'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import getDeployments from '../../utils/getDeployments'
import AbandonPlanetButton from '../abandon-planet/AbandonPlanetButton'
import AbandonPlanetDialog from '../abandon-planet/AbandonPlanetDialog'
import ConquestCountdown from '../conquest/ConquestCountdown'
import SendFleetDialog from '../dialogs/SendFleetDialog'
import PlanetCard from '../planet-card/PlanetCard'
import FastExplorePlanetButton from './FastExplorePlanetButton'

type PlanetListProps = {
  planets: PlanetType[]
  canAbandon?: boolean
  onConquestEnd: () => void
  onResult: (result: ExplorePlanetResult) => void
}

// Planets with their actions, shared by the galaxies and the planets section.
function PlanetList({ planets, canAbandon = false, onConquestEnd, onResult }: PlanetListProps) {
  const { translate } = useTranslations()
  const { player, selectedPlanet } = usePlayer()
  const [order, setOrder] = useState<{ target: PlanetType; origin: string }>()
  // Kept here, so the dialog can explain an error after the planet leaves the list.
  const [planetToAbandon, setPlanetToAbandon] = useState<PlanetType>()

  if (!player || !selectedPlanet) {
    return null
  }

  const deployments = getDeployments(player)

  return (
    <>
      <Stack
        direction={'row'}
        sx={{
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 1
        }}
      >
        {planets.map((planet) => {
          const planetLabel = formatCoordinatesLabel(planet.coordinates)
          // the data of the player can still have a colony that was already lost
          const isOwned = canAbandon && planet.owner?.username === player.user.username
          // the own colony of the player has the builds and heroes that the dialog needs
          const colony = player.planets.colonies.find((colony) =>
            isPlanetCoordinates(colony, planet.coordinates)
          )
          const stationed = deployments
            .filter(({ planet: location }) => isPlanetCoordinates(location, planet.coordinates))
            .flatMap(({ units }) => units)
            .reduce((count, item) => count + item.amount, 0)

          return (
            <Box key={planetLabel}>
              <Paper>
                <Stack
                  sx={{
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}
                >
                  <PlanetCard planet={planet}>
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
                            {formatCoordinatesLabel(planet.coordinates)}
                          </Typography>
                        </Tooltip>
                      </Paper>
                    </Box>

                    {/* Fleet action buttons */}
                    <Box
                      sx={{
                        position: 'absolute',
                        right: 0,
                        bottom: 0,
                        padding: 1
                      }}
                    >
                      <Paper variant="outlined">
                        <Stack
                          direction={'column'}
                          sx={{
                            justifyContent: 'flex-start',
                            alignItems: 'center'
                          }}
                        >
                          <FastExplorePlanetButton planet={planet} onExplorePlanet={onResult} />
                          <Tooltip title={translate('SEND_FLEET_LABEL')}>
                            <span>
                              <IconButton
                                aria-label={translate('SEND_FLEET_TO_PLANET_BUTTON', planetLabel)}
                                size="small"
                                onClick={() =>
                                  setOrder({
                                    origin: formatCoordinatesLabel(selectedPlanet.coordinates),
                                    target: planet
                                  })
                                }
                              >
                                <RocketLaunchIcon fontSize="inherit" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </Paper>
                    </Box>
                    {isOwned && colony && (
                      <Box sx={{ position: 'absolute', top: 0, right: 0 }}>
                        <AbandonPlanetButton
                          planet={colony}
                          onClick={() => setPlanetToAbandon(colony)}
                        />
                      </Box>
                    )}
                  </PlanetCard>
                  {/* as wide as the planet image: long names wrap */}
                  <Box sx={{ width: 200 }}>
                    {planet.conquests?.map((conquest) => (
                      <ConquestCountdown
                        key={conquest.conqueror}
                        conquest={conquest}
                        onEnd={onConquestEnd}
                      />
                    ))}
                  </Box>
                  {planet.owner && (
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      sx={{ width: 200, textAlign: 'center', overflowWrap: 'anywhere' }}
                    >
                      {translate('PLANETS_OWNER', formatOwner(planet.owner))}
                    </Typography>
                  )}
                  {!!stationed && (
                    <Typography variant="caption" color="primary">
                      {translate('DEPLOY_STATIONED', stationed)}
                    </Typography>
                  )}
                </Stack>
              </Paper>
            </Box>
          )
        })}
      </Stack>

      {order && (
        <SendFleetDialog
          target={order.target}
          initialOrigin={order.origin}
          player={player}
          onClose={() => setOrder(undefined)}
          onSent={(message) => {
            setOrder(undefined)
            onResult({ severity: 'success', message })
          }}
        />
      )}

      {planetToAbandon && (
        <AbandonPlanetDialog
          planet={planetToAbandon}
          onClose={() => setPlanetToAbandon(undefined)}
        />
      )}
    </>
  )
}

export default PlanetList

function formatOwner({ username, allianceName }: PlanetOwnerType) {
  return allianceName ? `${username} [${allianceName}]` : username
}
