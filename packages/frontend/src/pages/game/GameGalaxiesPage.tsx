import { useCallback, useEffect, useRef, useState } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Snackbar from '@mui/material/Snackbar'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch'
import NavigateNextRoundedIcon from '@mui/icons-material/NavigateNextRounded'
import NavigateBeforeRoundedIcon from '@mui/icons-material/NavigateBeforeRounded'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import {
  GALAXIES,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/src/domain/types/IPlanet'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import { useFleet } from '../../store/FleetContext'
import { getGalaxy } from '../../endpoints/game/galaxyEndpoints'
import ConquestCountdown from '../../components/conquest/ConquestCountdown'
import PlanetCard from '../../components/planet-card/PlanetCard'
import Loader from '../../components/loader/Loader'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import SendFleetDialog from '../../components/dialogs/SendFleetDialog'
import ExplorePlanetDialog from '../../components/dialogs/ExplorePlanetDialog'
import useExplorePlanet, { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import getDeployments from '../../utils/getDeployments'

const CONQUEST_REFRESH_DELAY = 2_000
const CONQUEST_REFRESH_INTERVAL = 15_000

function GameGalaxiesPage() {
  const { translate } = useTranslations()
  const { player, isPlayerLoading, selectedPlanet } = usePlayer()
  const [order, setOrder] = useState<{ target: PlanetType; origin: string }>()
  const { fleets } = useFleet()

  const [galaxy, setGalaxy] = useState(selectedPlanet?.coordinates.galaxy || 0)
  const [sector, setSector] = useState(selectedPlanet?.coordinates.sector || 0)
  const [system, setSystem] = useState(selectedPlanet?.coordinates.system || 0)

  const [planets, setPlanets] = useState<PlanetType[]>([])
  const [explorePlanetResult, setExplorePlanetResult] = useState<ExplorePlanetResult>()
  const [isExplorePlanetDialogOpen, setIsExplorePlanetDialogOpen] = useState(false)

  useEffect(() => {
    if (selectedPlanet) {
      setGalaxy((galaxy) => galaxy || selectedPlanet.coordinates.galaxy)
      setSector((sector) => sector || selectedPlanet.coordinates.sector)
      setSystem((system) => system || selectedPlanet.coordinates.system)
    }
  }, [selectedPlanet])

  // A response older than the last request is ignored: the player can change the system meanwhile.
  const lastRequest = useRef(0)
  const refreshPlanets = useCallback(async () => {
    if (galaxy && sector && system) {
      const request = ++lastRequest.current
      const response = await getGalaxy(galaxy, sector, system)
      if (request === lastRequest.current) {
        setPlanets(response.data.planets)
      }
    }
  }, [galaxy, sector, system])

  // Reload the system when a flight of the player starts or lands (exploration, colonies...).
  const flightsKey = fleets.map((fleet) => fleet.taskId).join()
  useEffect(() => {
    refreshPlanets()
  }, [refreshPlanets, flightsKey])

  // The engine settles a conquest after its last second: reload a moment later.
  const conquestRefresh = useRef<ReturnType<typeof setTimeout>>(undefined)
  const refreshAfterConquest = useCallback(() => {
    clearTimeout(conquestRefresh.current)
    conquestRefresh.current = setTimeout(refreshPlanets, CONQUEST_REFRESH_DELAY)
  }, [refreshPlanets])
  useEffect(() => () => clearTimeout(conquestRefresh.current), [refreshPlanets])

  // The engine can be late, and a conquest can be cancelled before its end.
  const hasConquests = planets.some(({ conquests }) => conquests?.length)
  useEffect(() => {
    if (!hasConquests) {
      return
    }
    const timer = setInterval(() => {
      // Keep the last data after an error and try again in the next interval.
      refreshPlanets().catch(() => undefined)
    }, CONQUEST_REFRESH_INTERVAL)
    return () => clearInterval(timer)
  }, [hasConquests, refreshPlanets])

  if (!player || isPlayerLoading || !selectedPlanet) {
    return <Loader isLoading />
  }

  const deployments = getDeployments(player)
  return (
    <Stack
      sx={{
        gap: 1
      }}
    >
      <Paper variant="outlined">
        <Box
          sx={{
            padding: 1,
            position: 'relative'
          }}
        >
          {/* Explore any planet button */}
          <Box
            sx={{
              position: 'absolute',
              right: 8,
              top: 8
            }}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<TravelExploreIcon />}
              onClick={() => setIsExplorePlanetDialogOpen(true)}
            >
              {translate('EXPLORE_PLANET_DIALOG_OPEN_BUTTON')}
            </Button>
          </Box>

          <Stack
            direction={'row'}
            sx={{
              gap: 3,
              padding: 1,
              justifyContent: 'center'
            }}
          >
            {/* Galaxy selector */}
            <Stack
              sx={{
                gap: 1,
                justifyContent: 'center'
              }}
            >
              <Stack
                direction={'row'}
                sx={{
                  gap: 0.5,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              >
                <Tooltip title={translate('PREVIOUS_GALAXY_SELECTOR', galaxy - 1)}>
                  <IconButton
                    size="small"
                    disabled={galaxy === 1}
                    onClick={() => setGalaxy((galaxy) => galaxy - 1)}
                  >
                    <NavigateBeforeRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Paper variant="outlined">
                  <Typography
                    variant="body1"
                    sx={{
                      textAlign: 'center',
                      padding: 1,
                      paddingLeft: 2,
                      paddingRight: 2
                    }}
                  >
                    {galaxy}
                  </Typography>
                </Paper>
                <Tooltip title={translate('NEXT_GALAXY_SELECTOR', galaxy + 1)}>
                  <IconButton
                    size="small"
                    disabled={galaxy === GALAXIES}
                    onClick={() => setGalaxy((galaxy) => galaxy + 1)}
                  >
                    <NavigateNextRoundedIcon />
                  </IconButton>
                </Tooltip>
              </Stack>

              <Typography
                variant="body1"
                sx={{
                  textAlign: 'center'
                }}
              >
                {translate('GALAXY_SELECTOR_LABEL')}
              </Typography>
            </Stack>

            {/* Sector selector */}
            <Stack
              sx={{
                gap: 1,
                justifyContent: 'center'
              }}
            >
              <Stack
                direction={'row'}
                sx={{
                  gap: 0.5,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              >
                <Tooltip title={translate('PREVIOUS_SECTOR_SELECTOR', sector - 1)}>
                  <IconButton
                    size="small"
                    disabled={sector === 1}
                    onClick={() => setSector((sector) => sector - 1)}
                  >
                    <NavigateBeforeRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Paper variant="outlined">
                  <Typography
                    variant="body1"
                    sx={{
                      textAlign: 'center',
                      padding: 1,
                      paddingLeft: 2,
                      paddingRight: 2
                    }}
                  >
                    {sector}
                  </Typography>
                </Paper>
                <Tooltip title={translate('NEXT_SECTOR_SELECTOR', sector + 1)}>
                  <IconButton
                    size="small"
                    disabled={sector === SECTORS_PER_GALAXIES}
                    onClick={() => setSector((sector) => sector + 1)}
                  >
                    <NavigateNextRoundedIcon />
                  </IconButton>
                </Tooltip>
              </Stack>

              <Typography
                variant="body1"
                sx={{
                  textAlign: 'center'
                }}
              >
                {translate('SECTOR_SELECTOR_LABEL')}
              </Typography>
            </Stack>

            {/* System selector */}
            <Stack
              sx={{
                gap: 1,
                justifyContent: 'center'
              }}
            >
              <Stack
                direction={'row'}
                sx={{
                  gap: 0.5,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              >
                <Tooltip title={translate('PREVIOUS_SYSTEM_SELECTOR', system - 1)}>
                  <IconButton
                    size="small"
                    disabled={system === 1}
                    onClick={() => setSystem((system) => system - 1)}
                  >
                    <NavigateBeforeRoundedIcon />
                  </IconButton>
                </Tooltip>
                <Paper variant="outlined">
                  <Typography
                    variant="body1"
                    sx={{
                      textAlign: 'center',
                      padding: 1,
                      paddingLeft: 2,
                      paddingRight: 2
                    }}
                  >
                    {system}
                  </Typography>
                </Paper>
                <Tooltip title={translate('NEXT_SYSTEM_SELECTOR', system + 1)}>
                  <IconButton
                    size="small"
                    disabled={system === SYSTEM_PER_SECTORS}
                    onClick={() => setSystem((system) => system + 1)}
                  >
                    <NavigateNextRoundedIcon />
                  </IconButton>
                </Tooltip>
              </Stack>

              <Typography
                variant="body1"
                sx={{
                  textAlign: 'center'
                }}
              >
                {translate('SYSTEM_SELECTOR_LABEL')}
              </Typography>
            </Stack>
          </Stack>
        </Box>
      </Paper>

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
                          <FastExplorePlanetButton
                            planet={planet}
                            onExplorePlanet={setExplorePlanetResult}
                          />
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
                  </PlanetCard>
                  {/* as wide as the planet image: long names wrap */}
                  <Box sx={{ width: 200 }}>
                    {planet.conquests?.map((conquest) => (
                      <ConquestCountdown
                        key={conquest.conqueror}
                        conquest={conquest}
                        onEnd={refreshAfterConquest}
                      />
                    ))}
                  </Box>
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
            setExplorePlanetResult({ severity: 'success', message })
          }}
        />
      )}
      <ExplorePlanetDialog
        isOpen={isExplorePlanetDialogOpen}
        onClose={() => setIsExplorePlanetDialogOpen(false)}
        onExplorePlanet={setExplorePlanetResult}
      />

      <Snackbar
        open={!!explorePlanetResult}
        autoHideDuration={6_000}
        onClose={() => setExplorePlanetResult(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setExplorePlanetResult(undefined)}
          severity={explorePlanetResult?.severity}
          variant="filled"
        >
          {explorePlanetResult?.message}
        </Alert>
      </Snackbar>
    </Stack>
  )
}

export default GameGalaxiesPage

type FastExplorePlanetButtonProps = {
  planet: PlanetType
  onExplorePlanet: (result: ExplorePlanetResult) => void
}

// sends a single probe to the planet
function FastExplorePlanetButton({ planet, onExplorePlanet }: FastExplorePlanetButtonProps) {
  const { translate } = useTranslations()
  const { selectedPlanet } = usePlayer()
  const {
    explorePlanet,
    probesInThePlanet,
    amountOfProbesInThePlanet,
    hasFleetSlotsAvailable,
    currentPlayerFleets,
    maxPlayerFleets
  } = useExplorePlanet()

  const [disableActions, setDisableActions] = useState(false)

  const probeUnit = probesInThePlanet[0]?.unit

  const isSelectedPlanet =
    !!selectedPlanet && isPlanetCoordinates(planet, selectedPlanet.coordinates)

  async function fastExplorePlanetFleet() {
    if (probeUnit) {
      setDisableActions(true)
      const result = await explorePlanet(probeUnit.name, planet.coordinates)
      onExplorePlanet(result)
      setDisableActions(false)
    }
  }

  const tooltip = !hasFleetSlotsAvailable
    ? translate('EXPLORE_PLANET_NO_FLEETS_AVAILABLE', currentPlayerFleets, maxPlayerFleets)
    : !probeUnit
      ? translate('EXPLORE_PLANET_NO_PROBES_AVAILABLE')
      : translate('FAST_EXPLORE_PLANET_LABEL', amountOfProbesInThePlanet)

  return (
    <Tooltip title={tooltip}>
      <span>
        <IconButton
          aria-label={translate(
            'FAST_EXPLORE_PLANET_BUTTON',
            formatCoordinatesLabel(planet.coordinates)
          )}
          size="small"
          disabled={!probeUnit || !hasFleetSlotsAvailable || disableActions || isSelectedPlanet}
          onClick={fastExplorePlanetFleet}
        >
          <TravelExploreIcon fontSize="inherit" />
        </IconButton>
      </span>
    </Tooltip>
  )
}
