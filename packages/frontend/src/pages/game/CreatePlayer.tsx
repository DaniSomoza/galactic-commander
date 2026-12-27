import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Alert from '@mui/material/Alert'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import FormControl from '@mui/material/FormControl'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Select, { SelectChangeEvent } from '@mui/material/Select'

import { RaceType } from 'game-api-microservice/src/types/Race'

import { GAME_DASHBOARD_PATH, LOGIN_PATH } from '../../routes/routes'
import { GameInfoProvider, useGameInfo } from '../../store/GameInfoContext'
import { useTranslations } from '../../store/TranslationContext'
import Stepper from '../../components/stepper/Stepper'
import Loader from '../../components/loader/Loader'
import { PlayerProvider, usePlayer } from '../../store/PlayerContext'
import { useAuthorization } from '../../store/AuthorizationContext'
import ConnectionError from '../../components/connection-error/ConnectionError'
import usePlayerStatus from '../../hooks/usePlayerStatus'
import useTaskTracking from '../../hooks/useTaskTracking'
import { getErrorStatus } from '../../utils/apiErrors'

// The player exists some seconds after the order, when the engine processes it. The order can come
// from this page before a reload, so check it also while the form is shown.
const PENDING_PLAYER_INTERVAL = 2_000

function CreatePlayerPage() {
  const { races } = useGameInfo()
  const firstAvailableRace = races.find((race) => race.isAvailable)
  const [selectedRace = firstAvailableRace, setSelectedRace] = useState<RaceType>()

  const { translate } = useTranslations()
  const { sessionToken } = useAuthorization()
  const { player, createNewPlayer, createPlayerTaskId } = usePlayer()
  const { status, retry } = usePlayerStatus()
  const [creation, setCreation] = useState<'ORDERED' | 'FAILED'>()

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

  useEffect(() => {
    if (status === 'MISSING') {
      const timer = setInterval(retry, PENDING_PLAYER_INTERVAL)
      return () => clearInterval(timer)
    }
  }, [status, retry])

  async function create(raceName: string) {
    setCreation('ORDERED')
    try {
      await createNewPlayer(raceName)
    } catch (error) {
      // a conflict means that the player was already ordered
      if (getErrorStatus(error) !== 409) {
        setCreation('FAILED')
      }
    }
  }

  const { isTaskProcessed, isTaskError, stopTaskPolling } = useTaskTracking(createPlayerTaskId)

  useEffect(() => {
    if (isTaskProcessed) {
      stopTaskPolling()
      navigate(GAME_DASHBOARD_PATH)
    }
  }, [isTaskProcessed, stopTaskPolling, navigate])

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

  const hasFailed = isTaskError || creation === 'FAILED'
  const isLoading = !hasFailed && (!!creation || !!createPlayerTaskId)

  return (
    <Container component="main" maxWidth="xs" disableGutters>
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
                  label: 'Select race',
                  content: (
                    <SelectRaceStep selectedRace={selectedRace} setSelectedRace={setSelectedRace} />
                  )
                },
                {
                  label: 'Confirm',
                  content: (
                    <ConfirmAndCreatePlayerStep selectedRace={selectedRace} createPlayer={create} />
                  )
                }
              ]}
              onFinish={() => create(selectedRace.name)}
            />
          ) : (
            <Loader isLoading loadingText="Creating new player..." />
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

type SelectRaceStepProps = {
  selectedRace: RaceType
  setSelectedRace: React.Dispatch<RaceType | undefined>
}

function SelectRaceStep({ selectedRace, setSelectedRace }: SelectRaceStepProps) {
  const { races } = useGameInfo()
  const { translate } = useTranslations()

  function onSelectRace(event: SelectChangeEvent) {
    const raceName = event.target.value
    const selectedRace = races.find((race) => race.name === raceName)

    setSelectedRace(selectedRace)
  }

  return (
    <FormControl fullWidth>
      <InputLabel id="select-race-label">Race</InputLabel>
      <Select
        labelId="select-race-label"
        id="race-select"
        value={selectedRace.name}
        label="Race"
        onChange={onSelectRace}
      >
        {races.map((race) => (
          <MenuItem value={race.name} key={race.name} disabled={!race.isAvailable}>
            {translate(race.name)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}

type ConfirmAndCreatePlayerStepProps = {
  selectedRace: RaceType
  createPlayer: (raceName: string) => void
}

function ConfirmAndCreatePlayerStep({
  selectedRace,
  createPlayer
}: ConfirmAndCreatePlayerStepProps) {
  const { translate } = useTranslations()

  return (
    <div>
      <div>Race: {translate(selectedRace.name)}</div>

      <Stack
        sx={{
          justifyContent: 'center',
          alignItems: 'center',
          mt: 3
        }}
      >
        <Button variant="contained" onClick={() => createPlayer(selectedRace.name)}>
          Create Player
        </Button>
      </Stack>
    </div>
  )
}
