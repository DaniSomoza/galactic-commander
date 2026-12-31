import { useEffect } from 'react'
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router'
import Backdrop from '@mui/material/Backdrop'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'

import { useAuthorization } from '../../store/AuthorizationContext'
import { GameInfoProvider } from '../../store/GameInfoContext'
import { PlayerProvider } from '../../store/PlayerContext'
import { ResearchProvider } from '../../store/ResearchContext'
import { PlayerResourcesProvider } from '../../store/PlayerResourcesContext'
import {
  GAME_CREATE_PLAYER_PATH,
  GAME_DASHBOARD_PATH,
  GAME_FLEETS_PATH,
  GAME_GALAXIES_PATH,
  GAME_PLANETS_PATH,
  LOGIN_PATH
} from '../../routes/routes'
import GameNavigationBar from '../../components/game-navigation-bar/GameNavigationBar'
import MessagesButton from '../../components/messages-button/MessagesButton'
import PlanetsBar from '../../components/planets-bar/PlanetsBar'
import FleetsLabel from '../../components/fleets-label/FleetsLabel'
import PlanetsLabel from '../../components/planets-label/PlanetsLabel'
import PopulationLabel from '../../components/population-label/PopulationLabel'
import EnergyLabel from '../../components/energy-label/EnergyLabel'
import { BuildUnitsProvider, useBuildUnits } from '../../store/buildUnitsContext'
import ActiveResearch from '../../components/active-research/ActiveResearch'
import ActiveUnitsBuild from '../../components/active-units-build/ActiveUnitsBuild'
import DefensesLabel from '../../components/defenses-label/DefensesLabel'
import { useNavigationMenu } from '../../store/NavigationMenuContext'
import { FleetProvider } from '../../store/FleetContext'
import { MessagesProvider } from '../../store/MessagesContext'
import ConnectionError from '../../components/connection-error/ConnectionError'
import usePlayerStatus from '../../hooks/usePlayerStatus'
import useScrollToTop from '../../hooks/useScrollToTop'
import FleetsOverview from '../../components/fleets-overview/FleetsOverview'

const DRAWER_WIDTH = 200
// four cards in a row, with their gaps
const CONTENT_WIDTH = 848

const SECTIONS_WITH_FLEETS = [
  GAME_DASHBOARD_PATH,
  `/${GAME_GALAXIES_PATH}`,
  `/${GAME_PLANETS_PATH}`,
  `/${GAME_FLEETS_PATH}`
]

function GamePage() {
  const { sessionToken } = useAuthorization()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useScrollToTop()
  const showFleets = SECTIONS_WITH_FLEETS.some((path) => matchPath(path, pathname))
  const isFleetsSection = !!matchPath(`/${GAME_FLEETS_PATH}`, pathname)
  const { isSmallScreen, isMenuOpen, closeMenu } = useNavigationMenu()

  const { status, retry } = usePlayerStatus()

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
      navigate(LOGIN_PATH)
    }
  }, [sessionToken, navigate])

  useEffect(() => {
    if (sessionToken && status === 'MISSING') {
      navigate(GAME_CREATE_PLAYER_PATH)
    }
  }, [sessionToken, status, navigate])

  return (
    <>
      {/* Game Navigation Left Bar */}
      {isSmallScreen && (
        <Backdrop
          open={isMenuOpen}
          onClick={closeMenu}
          sx={{ zIndex: (theme) => theme.zIndex.appBar - 1 }}
        />
      )}
      <GameNavigationBar drawerWidth={DRAWER_WIDTH} />
      <MessagesButton />

      <Stack
        sx={{
          flexDirection: { xs: 'column-reverse', lg: 'row' },
          alignItems: { lg: 'flex-start' },
          // the menu is over the page in the small screens
          paddingLeft: { md: `${DRAWER_WIDTH}px` }
        }}
      >
        {/* Player game stats */}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Stack
            direction="column"
            spacing={2}
            sx={{ maxWidth: CONTENT_WIDTH, margin: '0 auto', padding: 1 }}
          >
            {status === 'ERROR' && <ConnectionError onRetry={retry} />}

            <Stack
              direction="row"
              spacing={2}
              component="section"
              sx={{
                justifyContent: 'flex-end',
                alignItems: 'flex-end'
              }}
            >
              <DefensesLabel />

              <FleetsLabel />

              <PlanetsLabel />

              <PopulationLabel />

              <EnergyLabel />
            </Stack>

            {/* Research of the player and builds of the selected planet */}
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Box component="section">
                <ActiveResearch />
              </Box>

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
            <FleetsOverview isVisible={showFleets} showEmptyMessage={isFleetsSection} />

            {/* current selected Page */}
            <Box component="main">
              <Outlet />
            </Box>
          </Stack>
        </Box>

        <PlanetsBar />
      </Stack>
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
