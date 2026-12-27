import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'

import { RaceType } from 'game-api-microservice/src/types/Race'

import { GAME_DASHBOARD_PATH, LOGIN_PATH } from '../../routes/routes'
import { GameInfoProvider, useGameInfo } from '../../store/GameInfoContext'
import { useTranslations } from '../../store/TranslationContext'
import Stepper from '../../components/stepper/Stepper'
import RaceDetails from '../../components/race-details/RaceDetails'
import RaceSelector from '../../components/race-selector/RaceSelector'
import Loader from '../../components/loader/Loader'
import { PlayerProvider, usePlayer } from '../../store/PlayerContext'
import { useAuthorization } from '../../store/AuthorizationContext'
import ConnectionError from '../../components/connection-error/ConnectionError'
import usePlayerStatus from '../../hooks/usePlayerStatus'
import useTaskTracking from '../../hooks/useTaskTracking'

function CreatePlayerPage() {
  const { races } = useGameInfo()
  const firstAvailableRace = races.find((race) => race.isAvailable)
  const [selectedRace = firstAvailableRace, setSelectedRace] = useState<RaceType>()

  const { translate } = useTranslations()
  const { sessionToken } = useAuthorization()
  const { player, createNewPlayer, createPlayerTaskId } = usePlayer()
  const { status, retry } = usePlayerStatus()
  const [creation, setCreation] = useState<'SENDING' | 'FAILED'>()

  const navigate = useNavigate()

  useEffect(() => {
    if (player) {
      navigate(GAME_DASHBOARD_PATH)
    }
  }, [player, navigate])

  useEffect(() => {
    if (!sessionToken) {
      navigate(LOGIN_PATH)
    }
  }, [sessionToken, navigate])

  async function create(raceName: string) {
    setCreation('SENDING')
    try {
      await createNewPlayer(raceName)
      setCreation(undefined)
    } catch {
      // The player can exist or be already ordered (a conflict, or an answer that was lost).
      await retry()
      setCreation('FAILED')
    }
  }

  const { isTaskProcessed, isTaskError } = useTaskTracking(createPlayerTaskId)

  // Load the player also after an error: another order of the same user can have created it.
  useEffect(() => {
    if (isTaskProcessed || isTaskError) {
      retry()
    }
  }, [isTaskProcessed, isTaskError, retry])

  if (status === 'ERROR') {
    return (
      <Container component="main" maxWidth="xs" sx={{ marginTop: 4 }} disableGutters>
        <ConnectionError onRetry={retry} />
      </Container>
    )
  }

  if (!selectedRace || status !== 'MISSING') {
    return <Loader isLoading />
  }

  const isOrdered = !!createPlayerTaskId && !isTaskError
  const isLoading = creation === 'SENDING' || isOrdered
  const hasFailed = !isLoading && (isTaskError || creation === 'FAILED')

  return (
    <Container component="main" maxWidth="md" disableGutters>
      <Box
        component="section"
        sx={{
          marginTop: 4
        }}
      >
        {hasFailed && <Alert severity="error">{translate('CREATE_PLAYER_ERROR')}</Alert>}

        <Paper variant="outlined">
          {!isLoading ? (
            <Stepper
              steps={[
                {
                  label: translate('CREATE_PLAYER_SELECT_RACE'),
                  content: (
                    <SelectRaceStep selectedRace={selectedRace} setSelectedRace={setSelectedRace} />
                  )
                },
                {
                  label: translate('CREATE_PLAYER_CONFIRM'),
                  content: <ConfirmRaceStep selectedRace={selectedRace} />
                }
              ]}
              finishLabel={translate('CREATE_PLAYER_BUTTON')}
              onFinish={() => create(selectedRace.name)}
            />
          ) : (
            <Loader isLoading loadingText={translate('CREATE_PLAYER_LOADING')} />
          )}
        </Paper>
      </Box>
    </Container>
  )
}

function CreatePlayerPageWithGameProviders() {
  return (
    <GameInfoProvider>
      <PlayerProvider>
        <CreatePlayerPage />
      </PlayerProvider>
    </GameInfoProvider>
  )
}

export default CreatePlayerPageWithGameProviders

type RaceStepProps = {
  selectedRace: RaceType
}

type SelectRaceStepProps = RaceStepProps & {
  setSelectedRace: (race: RaceType) => void
}

function SelectRaceStep({ selectedRace, setSelectedRace }: SelectRaceStepProps) {
  const { races } = useGameInfo()

  return (
    <Stack sx={{ gap: 2 }}>
      <RaceSelector races={races} selectedRace={selectedRace} onSelectRace={setSelectedRace} />
      <RaceDetails race={selectedRace} />
    </Stack>
  )
}

function ConfirmRaceStep({ selectedRace }: RaceStepProps) {
  const { translate } = useTranslations()

  return (
    <Stack sx={{ gap: 2 }}>
      <Alert severity="warning">{translate('CREATE_PLAYER_CONFIRM_WARNING')}</Alert>
      <RaceDetails race={selectedRace} />
    </Stack>
  )
}
