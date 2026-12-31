import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { usePlayer } from '../../store/PlayerContext'
import { useFleet } from '../../store/FleetContext'
import { useTranslations } from '../../store/TranslationContext'
import useIncomingFleets from '../../hooks/useIncomingFleets'
import usePolling from '../../hooks/usePolling'
import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import getDeployments from '../../utils/getDeployments'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import ActiveFleet from '../active-fleet/ActiveFleet'
import SendFleetDialog from '../dialogs/SendFleetDialog'
import ResultSnackbar from '../result-snackbar/ResultSnackbar'
import DeployedUnits from './DeployedUnits'
import IncomingFleet from './IncomingFleet'
import ForeignUnits from './ForeignUnits'
import OwnPlanetUnits from './OwnPlanetUnits'
import PlanetConquest from './PlanetConquest'

const REFRESH_INTERVAL = 15_000
const ARRIVAL_REFRESH_DELAY = 2_000

type FleetsOverviewProps = {
  isVisible: boolean
  // it also shows the planets of the player with their units, and a message without fleets
  isFleetsSection?: boolean
}

// Fleet overview of the main interface: own flights, units deployed on foreign planets, fleets
// of other players heading to or leaving planets of the player (or where it has units) and units
// of other players already there.
// Where it is not visible, it still refreshes the player.
function FleetsOverview({ isVisible, isFleetsSection = false }: FleetsOverviewProps) {
  const { translate } = useTranslations()
  const { player, selectedPlanet } = usePlayer()
  const { fleets } = useFleet()
  const { incomingFleets, foreignUnits, conquests, isLoaded, isOutdated, refreshFleets } =
    useIncomingFleets()
  const [movingFrom, setMovingFrom] = useState<PlanetType>()
  const [result, setResult] = useState<ExplorePlanetResult>()

  usePolling(refreshFleets, REFRESH_INTERVAL)

  // The engine settles an arrival or a conquest (and its battle) after its second: refresh a moment later.
  // One shared timer: simultaneous arrivals refresh once, after the last one.
  const arrivalRefresh = useRef<ReturnType<typeof setTimeout>>(undefined)
  const onFleetArrive = useCallback(() => {
    clearTimeout(arrivalRefresh.current)
    arrivalRefresh.current = setTimeout(refreshFleets, ARRIVAL_REFRESH_DELAY)
  }, [refreshFleets])
  useEffect(() => () => clearTimeout(arrivalRefresh.current), [])

  if (!isVisible || !player || !selectedPlanet) {
    return null
  }

  const deployments = getDeployments(player)
  // the principal planet is the first one, as in PlanetsBar
  const planets = [...player.planets.colonies].sort(
    (a, b) => Number(b.isPrincipal) - Number(a.isPrincipal)
  )
  const arriving = incomingFleets.filter((fleet) => fleet.direction === 'incoming')
  const leaving = incomingFleets.filter((fleet) => fleet.direction === 'outgoing')

  const isEmpty = [fleets, deployments, incomingFleets, foreignUnits, conquests].every(
    (list) => list.length === 0
  )

  return (
    <>
      {isFleetsSection && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_PLANETS', planets.length)}>
          {planets.map((planet) => (
            <OwnPlanetUnits
              key={formatCoordinatesLabel(planet.coordinates)}
              planet={planet}
              player={player}
              onSend={() => setMovingFrom(planet)}
            />
          ))}
        </FleetsSection>
      )}

      {isFleetsSection && isEmpty && isLoaded && !isOutdated && (
        <Paper variant="outlined" sx={{ padding: 2 }}>
          <Typography variant="body2" color="textSecondary">
            {translate('FLEETS_OVERVIEW_EMPTY')}
          </Typography>
        </Paper>
      )}

      {isOutdated && (
        <Alert severity="warning" variant="outlined">
          {translate('FLEETS_OVERVIEW_OUTDATED')}
        </Alert>
      )}

      {conquests.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_CONQUESTS', conquests.length)}>
          {conquests.map((conquest) => (
            <PlanetConquest
              key={`${formatCoordinatesLabel(conquest.planet.coordinates)}-${conquest.conqueror}`}
              conquest={conquest}
              onEnd={onFleetArrive}
            />
          ))}
        </FleetsSection>
      )}

      {fleets.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_IN_FLIGHT', fleets.length)}>
          {fleets.map((fleet) => (
            <ActiveFleet
              key={fleet.taskId}
              fleet={fleet}
              onFinishFleet={refreshFleets}
              onError={(message) => setResult({ severity: 'error', message })}
            />
          ))}
        </FleetsSection>
      )}

      {deployments.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_DEPLOYED', deployments.length)}>
          {deployments.map((deployment) => (
            <DeployedUnits
              key={`${formatCoordinatesLabel(deployment.planet.coordinates)}-${deployment.cargo === undefined ? 'surface' : 'orbit'}`}
              deployment={deployment}
              onMove={() => setMovingFrom(deployment.planet)}
            />
          ))}
        </FleetsSection>
      )}

      {arriving.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_INCOMING', arriving.length)}>
          {arriving.map((fleet) => (
            <IncomingFleet key={fleet.fleetId} fleet={fleet} onArrive={onFleetArrive} />
          ))}
        </FleetsSection>
      )}

      {leaving.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_OUTGOING', leaving.length)}>
          {leaving.map((fleet) => (
            <IncomingFleet key={fleet.fleetId} fleet={fleet} onArrive={onFleetArrive} />
          ))}
        </FleetsSection>
      )}

      {foreignUnits.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_FOREIGN', foreignUnits.length)}>
          {foreignUnits.map((units) => (
            <ForeignUnits key={units.id} foreignUnits={units} />
          ))}
        </FleetsSection>
      )}

      {movingFrom && (
        <SendFleetDialog
          target={selectedPlanet}
          initialOrigin={formatCoordinatesLabel(movingFrom.coordinates)}
          player={player}
          onClose={() => setMovingFrom(undefined)}
          onSent={(message) => {
            setMovingFrom(undefined)
            setResult({ severity: 'success', message })
          }}
        />
      )}

      <ResultSnackbar result={result} onClose={() => setResult(undefined)} />
    </>
  )
}

export default FleetsOverview

type FleetsSectionProps = {
  title: string
  children: ReactNode
}

function FleetsSection({ title, children }: FleetsSectionProps) {
  return (
    <Paper variant="outlined" component="section" aria-label={title} sx={{ padding: 1 }}>
      <Typography variant="subtitle2" sx={{ padding: 1, paddingTop: 0.5 }}>
        {title}
      </Typography>
      <Stack sx={{ gap: 1 }}>{children}</Stack>
    </Paper>
  )
}
