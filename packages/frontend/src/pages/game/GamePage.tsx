import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Container from '@mui/material/Container'
import Skeleton from '@mui/material/Skeleton'

import { useAuthorization } from '../../store/AuthorizationContext'
import { GameInfoProvider, useGameInfo } from '../../store/GameInfoContext'
import { PlayerProvider, usePlayer } from '../../store/PlayerContext'
import { ResearchProvider } from '../../store/ResearchContext'
import { PlayerResourcesProvider } from '../../store/PlayerResourcesContext'
import { GAME_CREATE_PLAYER_PATH, LOGIN_PATH } from '../../routes/routes'
import GameNavigationBar from '../../components/game-navigation-bar/GameNavigationBar'
import PlanetSelector from '../../components/planet-selector/PlanetSelector'
import FleetsLabel from '../../components/fleets-label/FleetsLabel'
import PlanetsLabel from '../../components/planets-label/PlanetsLabel'
import PopulationLabel from '../../components/population-label/PopulationLabel'
import EnergyLabel from '../../components/energy-label/EnergyLabel'
import GamePlanetSection from '../../components/game-planet-section/GamePlanetSection'
import { BuildUnitsProvider, useBuildUnits } from '../../store/buildUnitsContext'
import ActiveResearch from '../../components/active-research/ActiveResearch'
import ActiveUnitsBuild from '../../components/active-units-build/ActiveUnitsBuild'
import DefensesLabel from '../../components/defenses-label/DefensesLabel'
import { FleetProvider } from '../../store/FleetContext'
import { MessagesProvider } from '../../store/MessagesContext'
import FleetsOverview from '../../components/fleets-overview/FleetsOverview'

function GamePage() {
  const { logout, sessionToken } = useAuthorization()
  const navigate = useNavigate()

  const { loadPlayer } = usePlayer()
  const { selectedUniverse } = useGameInfo()

  const {
    activeBuildTroopsCountdown,
    activeBuildSpaceshipsCountdown,
    activeBuildDefensesCountdown,

    activeBuildTroops,
    activeBuildSpaceships,
    activeBuildDefenses
  } = useBuildUnits()

  useEffect(() => {
    if (!sessionToken) {
      logout()
      navigate(LOGIN_PATH)
    }
  }, [sessionToken, logout, navigate])

  useEffect(() => {
    async function checkPlayer() {
      try {
        await loadPlayer()
      } catch {
        navigate(GAME_CREATE_PLAYER_PATH)
      }
    }

    if (selectedUniverse && sessionToken) {
      checkPlayer()
    }
  }, [loadPlayer, selectedUniverse, sessionToken, navigate])

  const drawerWidth = 210

  return (
    <>
      {/* Game Navigation Left Bar */}
      <GameNavigationBar drawerWidth={drawerWidth} />

      {/* Player game stats */}
      <Box
        sx={{
          paddingLeft: `${drawerWidth}px`,
          maxWidth: '880px',
          margin: '0 auto'
        }}
      >
        <Box
          sx={{
            padding: 2
          }}
        >
          <Stack direction="column" spacing={2}>
            <Stack
              direction="row"
              spacing={2}
              component="section"
              sx={{
                justifyContent: 'flex-end',
                alignItems: 'flex-end'
              }}
            >
              <PlanetSelector />

              {/* separator */}
              <div style={{ flexGrow: 1 }} />

              <DefensesLabel />

              <FleetsLabel />

              <PlanetsLabel />

              <PopulationLabel />

              <EnergyLabel />
            </Stack>

            {/* Player current actions Bar */}
            <Stack direction="row" spacing={2}>
              <Box component="section">
                <GamePlanetSection />
              </Box>

              <Box component="section">
                <ActiveResearch />
              </Box>

              <Box component="section">
                {/* TODO: game stats? */}
                <Skeleton variant="rounded" height={'200px'} width={'200px'} />
              </Box>
            </Stack>

            {/* Player current planet actions Bar */}
            <Stack direction="row" spacing={2}>
              {/* Troops build */}
              <Box component="section">
                <ActiveUnitsBuild
                  activeBuildCountdown={activeBuildTroopsCountdown}
                  activeBuild={activeBuildTroops}
                />
              </Box>

              {/* Spaceships build */}
              <Box component="section">
                <ActiveUnitsBuild
                  activeBuildCountdown={activeBuildSpaceshipsCountdown}
                  activeBuild={activeBuildSpaceships}
                />
              </Box>

              {/* Defenses build */}
              <Box component="section">
                <ActiveUnitsBuild
                  activeBuildCountdown={activeBuildDefensesCountdown}
                  activeBuild={activeBuildDefenses}
                />
              </Box>
            </Stack>

            {/* Own flights, deployed units and incoming fleets */}
            <FleetsOverview />
          </Stack>

          {/* current selected Page */}
          <Container sx={{ marginTop: 2 }} component="main" disableGutters>
            <Outlet />
          </Container>
        </Box>
      </Box>
    </>
  )
}

function GamePageWithGameProviders() {
  return (
    <GameInfoProvider>
      <PlayerProvider>
        <ResearchProvider>
          <BuildUnitsProvider>
            <PlayerResourcesProvider>
              <FleetProvider>
                <MessagesProvider>
                  <GamePage />
                </MessagesProvider>
              </FleetProvider>
            </PlayerResourcesProvider>
          </BuildUnitsProvider>
        </ResearchProvider>
      </PlayerProvider>
    </GameInfoProvider>
  )
}

export default GamePageWithGameProviders
