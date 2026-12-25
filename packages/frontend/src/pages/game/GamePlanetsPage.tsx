import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Pagination from '@mui/material/Pagination'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import {
  getExploredPlanetsResponseType,
  PlanetTab,
  planetTabs
} from 'game-api-microservice/src/types/Planet'

import Loader from '../../components/loader/Loader'
import PlanetList from '../../components/planet-list/PlanetList'
import ResultSnackbar from '../../components/result-snackbar/ResultSnackbar'
import { getExploredPlanets } from '../../endpoints/game/planetEndpoints'
import useConquestRefresh from '../../hooks/useConquestRefresh'
import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import { useFleet } from '../../store/FleetContext'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'

const NO_PLANETS: getExploredPlanetsResponseType['planets'] = []

function GamePlanetsPage() {
  const { translate } = useTranslations()
  const { player } = usePlayer()
  const { fleets } = useFleet()

  const [{ tab, page }, setView] = useState<{ tab: PlanetTab; page: number }>({
    tab: 'OWN',
    page: 1
  })
  const [explored, setExplored] = useState<getExploredPlanetsResponseType>()
  const [hasError, setHasError] = useState(false)
  const [result, setResult] = useState<ExplorePlanetResult>()

  // A response older than the last request is ignored: the player can change the tab meanwhile.
  const lastRequest = useRef(0)
  const refreshPlanets = useCallback(() => {
    const request = ++lastRequest.current
    return getExploredPlanets(tab, page)
      .then(({ data }) => {
        if (request !== lastRequest.current) {
          return
        }
        setHasError(false)
        if (page > 1 && page > data.pages) {
          // the last planets of the page have changed of tab
          setView({ tab, page: Math.max(1, data.pages) })
        } else {
          setExplored(data)
        }
      })
      .catch(() => {
        if (request === lastRequest.current) {
          setHasError(true)
        }
      })
  }, [tab, page])

  // Reload when a flight starts or lands, and when the player gets or loses a colony.
  const flightsKey = fleets.map((fleet) => fleet.taskId).join()
  const coloniesKey = player?.planets.colonies
    .map(({ coordinates }) => formatCoordinatesLabel(coordinates))
    .join()
  useEffect(() => {
    refreshPlanets()
  }, [refreshPlanets, flightsKey, coloniesKey])

  const planets = explored?.planets ?? NO_PLANETS
  const refreshAfterConquest = useConquestRefresh(planets, refreshPlanets)

  function changeView(view: { tab: PlanetTab; page: number }) {
    // pressing the current page would remove its planets without loading them again
    if (view.tab === tab && view.page === page) {
      return
    }
    setExplored(undefined)
    setHasError(false)
    setView(view)
  }

  return (
    <Stack sx={{ gap: 1 }}>
      <Paper variant="outlined">
        <Tabs
          value={tab}
          onChange={(_event, tab: PlanetTab) => changeView({ tab, page: 1 })}
          variant="fullWidth"
          aria-label={translate('NAV_BAR_PLANETS')}
        >
          {planetTabs.map((tab) => (
            <Tab key={tab} value={tab} label={translate(`PLANETS_TAB_${tab}`)} />
          ))}
        </Tabs>
      </Paper>

      {hasError && <Alert severity="error">{translate('PLANETS_ERROR')}</Alert>}

      {!explored && !hasError && <Loader isLoading />}

      {explored && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
          {explored.total
            ? translate('PLANETS_TOTAL', explored.total)
            : translate(`PLANETS_EMPTY_${tab}`)}
        </Typography>
      )}

      <PlanetList
        planets={planets}
        canAbandon
        onConquestEnd={refreshAfterConquest}
        onResult={setResult}
      />

      {!!explored && explored.pages > 1 && (
        <Pagination
          page={page}
          count={explored.pages}
          onChange={(_event, page) => changeView({ tab, page })}
          sx={{ alignSelf: 'center' }}
        />
      )}

      <ResultSnackbar result={result} onClose={() => setResult(undefined)} />
    </Stack>
  )
}

export default GamePlanetsPage
