import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Paper from '@mui/material/Paper'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { usePlayer } from '../../store/PlayerContext'
import { useFleet } from '../../store/FleetContext'
import { useGameInfo } from '../../store/GameInfoContext'
import { useTranslations } from '../../store/TranslationContext'
import useIncomingFleets from '../../hooks/useIncomingFleets'
import getDeployments, { Deployment } from '../../utils/getDeployments'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import ActiveFleet from '../active-fleet/ActiveFleet'
import SendFleetDialog from '../dialogs/SendFleetDialog'
import DeployedUnits from './DeployedUnits'
import IncomingFleet from './IncomingFleet'
import ForeignUnits from './ForeignUnits'

// Fleet overview of the main interface: own flights, units deployed on foreign planets, fleets
// of other players heading to or leaving planets of the player (or where it has units) and units
// of other players already there.
function FleetsOverview() {
  const { translate } = useTranslations()
  const { player, selectedPlanet, loadPlayer } = usePlayer()
  const { fleets } = useFleet()
  const { selectedUniverse } = useGameInfo()
  const { incomingFleets, foreignUnits, loadIncomingFleets } = useIncomingFleets()
  const [movingFrom, setMovingFrom] = useState<Deployment>()
  const [sentMessage, setSentMessage] = useState('')

  const onIncomingFleetArrive = useCallback(async () => {
    // a battle may have changed the units of the player
    await loadPlayer()
    await loadIncomingFleets()
  }, [loadPlayer, loadIncomingFleets])

  if (!player || !selectedPlanet) {
    return null
  }

  const deployments = getDeployments(player)
  const arriving = incomingFleets.filter((fleet) => fleet.direction === 'incoming')
  const leaving = incomingFleets.filter((fleet) => fleet.direction === 'outgoing')

  return (
    <>
      {fleets.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_IN_FLIGHT', fleets.length)}>
          {fleets.map((fleet) => (
            <ActiveFleet key={fleet.taskId} fleet={fleet} onFinishFleet={loadIncomingFleets} />
          ))}
        </FleetsSection>
      )}

      {deployments.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_DEPLOYED', deployments.length)}>
          {deployments.map((deployment) => (
            <DeployedUnits
              key={formatCoordinatesLabel(deployment.planet.coordinates) + deployment.cargo}
              deployment={deployment}
              onMove={() => setMovingFrom(deployment)}
            />
          ))}
        </FleetsSection>
      )}

      {arriving.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_INCOMING', arriving.length)}>
          {arriving.map((fleet) => (
            <IncomingFleet key={fleet.fleetId} fleet={fleet} onArrive={onIncomingFleetArrive} />
          ))}
        </FleetsSection>
      )}

      {leaving.length > 0 && (
        <FleetsSection title={translate('FLEETS_OVERVIEW_OUTGOING', leaving.length)}>
          {leaving.map((fleet) => (
            <IncomingFleet key={fleet.fleetId} fleet={fleet} onArrive={onIncomingFleetArrive} />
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
          universeName={selectedUniverse?.name}
          initialOrigin={formatCoordinatesLabel(movingFrom.planet.coordinates)}
          player={player}
          onClose={() => setMovingFrom(undefined)}
          onSent={(message) => {
            setMovingFrom(undefined)
            setSentMessage(message)
          }}
        />
      )}

      <Snackbar
        open={!!sentMessage}
        autoHideDuration={6_000}
        onClose={() => setSentMessage('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSentMessage('')} severity="success" variant="filled">
          {sentMessage}
        </Alert>
      </Snackbar>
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
