import { useCallback, useEffect, useRef, useState } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Button from '@mui/material/Button'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import NavigateNextRoundedIcon from '@mui/icons-material/NavigateNextRounded'
import NavigateBeforeRoundedIcon from '@mui/icons-material/NavigateBeforeRounded'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import {
  GALAXIES,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/src/domain/types/IPlanet'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import { useFleet } from '../../store/FleetContext'
import { getGalaxy } from '../../endpoints/game/galaxyEndpoints'
import PlanetList from '../../components/planet-list/PlanetList'
import ResultSnackbar from '../../components/result-snackbar/ResultSnackbar'
import Loader from '../../components/loader/Loader'
import ExplorePlanetDialog from '../../components/dialogs/ExplorePlanetDialog'
import useConquestRefresh from '../../hooks/useConquestRefresh'
import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'

function GameGalaxiesPage() {
  const { translate } = useTranslations()
  const { player, isPlayerLoading, selectedPlanet } = usePlayer()
  const { fleets } = useFleet()

  const [galaxy, setGalaxy] = useState(selectedPlanet?.coordinates.galaxy || 0)
  const [sector, setSector] = useState(selectedPlanet?.coordinates.sector || 0)
  const [system, setSystem] = useState(selectedPlanet?.coordinates.system || 0)

  const [planets, setPlanets] = useState<PlanetType[]>([])
  const [result, setResult] = useState<ExplorePlanetResult>()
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

  const refreshAfterConquest = useConquestRefresh(planets, refreshPlanets)

  if (!player || isPlayerLoading || !selectedPlanet) {
    return <Loader isLoading />
  }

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

      <PlanetList planets={planets} onConquestEnd={refreshAfterConquest} onResult={setResult} />

      <ExplorePlanetDialog
        isOpen={isExplorePlanetDialogOpen}
        onClose={() => setIsExplorePlanetDialogOpen(false)}
        onExplorePlanet={setResult}
      />

      <ResultSnackbar result={result} onClose={() => setResult(undefined)} />
    </Stack>
  )
}

export default GameGalaxiesPage
