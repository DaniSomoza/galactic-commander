import { useEffect, useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Paper from '@mui/material/Paper'
import Box from '@mui/material/Box'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import CloseIcon from '@mui/icons-material/Close'
import AlarmIcon from '@mui/icons-material/Alarm'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'

import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import {
  GALAXIES,
  PLANETS_PER_SYSTEM,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/src/types/IPlanet'
import getFleetDuration from 'game-engine/src/engine/fleets/getFleetDuration'
import isPlanetCoordinates from 'game-engine/src/engine/planets/isPlanetCoordinates'
import { EXPLORE_FLEET_UNITS_AMOUNT } from 'game-engine/src/engine/fleets/isValidExploreFleet'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import useExplorePlanet, { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatTimer from '../../utils/formatTimer'
import millisToSeconds from '../../utils/millisToSeconds'
import UnitCard from '../unit-card/UnitCard'

type ExplorePlanetDialogProps = {
  isOpen: boolean
  onClose: () => void
  initialCoordinates?: PlanetCoordinatesType
  onExplorePlanet?: (result: ExplorePlanetResult) => void
}

type CoordinateKey = keyof PlanetCoordinatesType

const MAX_COORDINATES: Record<CoordinateKey, number> = {
  galaxy: GALAXIES,
  sector: SECTORS_PER_GALAXIES,
  system: SYSTEM_PER_SECTORS,
  planet: PLANETS_PER_SYSTEM
}

const COORDINATE_KEYS: CoordinateKey[] = ['galaxy', 'sector', 'system', 'planet']

const COORDINATE_LABELS: Record<CoordinateKey, string> = {
  galaxy: 'GALAXY_SELECTOR_LABEL',
  sector: 'SECTOR_SELECTOR_LABEL',
  system: 'SYSTEM_SELECTOR_LABEL',
  planet: 'PLANET_SELECTOR_LABEL'
}

function isValidCoordinates(coordinates: PlanetCoordinatesType): boolean {
  return COORDINATE_KEYS.every((key) => {
    const value = coordinates[key]
    return Number.isInteger(value) && value >= 1 && value <= MAX_COORDINATES[key]
  })
}

function ExplorePlanetDialog({
  isOpen,
  onClose,
  initialCoordinates,
  onExplorePlanet
}: ExplorePlanetDialogProps) {
  const { translate } = useTranslations()
  const { player, selectedPlanet } = usePlayer()
  const {
    explorePlanet,
    probesInThePlanet,
    hasFleetSlotsAvailable,
    currentPlayerFleets,
    maxPlayerFleets
  } = useExplorePlanet()

  const defaultCoordinates = initialCoordinates ||
    selectedPlanet?.coordinates || { galaxy: 1, sector: 1, system: 1, planet: 1 }

  const [coordinates, setCoordinates] = useState<PlanetCoordinatesType>(defaultCoordinates)
  const [selectedProbeName, setSelectedProbeName] = useState<string>()
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string>()

  // reset the dialog state every time it is opened
  useEffect(() => {
    if (isOpen) {
      setCoordinates(
        initialCoordinates ||
          selectedPlanet?.coordinates || { galaxy: 1, sector: 1, system: 1, planet: 1 }
      )
      setError(undefined)
    }
  }, [isOpen, initialCoordinates, selectedPlanet])

  // select the first probe available by default
  useEffect(() => {
    const isSelectedProbeAvailable = probesInThePlanet.some(
      ({ unit }) => unit.name === selectedProbeName
    )

    if (!isSelectedProbeAvailable) {
      setSelectedProbeName(probesInThePlanet[0]?.unit.name)
    }
  }, [probesInThePlanet, selectedProbeName])

  const selectedProbe = probesInThePlanet.find(({ unit }) => unit.name === selectedProbeName)

  const hasValidCoordinates = isValidCoordinates(coordinates)
  const isOriginPlanet = !!selectedPlanet && isPlanetCoordinates(selectedPlanet, coordinates)

  const fleetDuration =
    selectedPlanet && player && selectedProbe && hasValidCoordinates
      ? getFleetDuration(
          selectedPlanet,
          { coordinates },
          [{ unit: selectedProbe.unit, amount: EXPLORE_FLEET_UNITS_AMOUNT }],
          player
        )
      : 0

  const validationError = !hasFleetSlotsAvailable
    ? translate('EXPLORE_PLANET_NO_FLEETS_AVAILABLE', currentPlayerFleets, maxPlayerFleets)
    : probesInThePlanet.length === 0
      ? translate('EXPLORE_PLANET_NO_PROBES_AVAILABLE')
      : !hasValidCoordinates
        ? translate('EXPLORE_PLANET_INVALID_COORDINATES')
        : isOriginPlanet
          ? translate('EXPLORE_PLANET_ORIGIN_PLANET')
          : undefined

  const isSendDisabled = !!validationError || !selectedProbe || isSending

  function updateCoordinate(key: CoordinateKey, value: string) {
    setCoordinates((coordinates) => ({ ...coordinates, [key]: Number(value) }))
  }

  async function sendExploreFleet() {
    if (!selectedProbe) {
      return
    }

    setIsSending(true)
    setError(undefined)

    const result = await explorePlanet(selectedProbe.unit.name, coordinates)

    setIsSending(false)

    if (result.severity === 'error') {
      setError(result.message)
      return
    }

    onExplorePlanet?.(result)
    onClose()
  }

  return (
    <Dialog onClose={onClose} open={isOpen} aria-labelledby="explore-planet-dialog-title">
      <DialogTitle sx={{ m: 0, p: 2 }} id="explore-planet-dialog-title">
        {translate('EXPLORE_PLANET_DIALOG_TITLE')}
      </DialogTitle>

      <IconButton
        aria-label={translate('EXPLORE_PLANET_DIALOG_CLOSE')}
        onClick={onClose}
        sx={(theme) => ({
          position: 'absolute',
          right: 8,
          top: 8,
          color: theme.palette.grey[500]
        })}
      >
        <CloseIcon />
      </IconButton>

      <DialogContent dividers>
        <Stack gap={2}>
          {/* origin planet */}
          {selectedPlanet && (
            <Typography variant="body2" color="text.secondary">
              {translate(
                'EXPLORE_PLANET_DIALOG_ORIGIN',
                selectedPlanet.name,
                formatCoordinatesLabel(selectedPlanet.coordinates)
              )}
            </Typography>
          )}

          {/* target planet coordinates */}
          <Stack direction={'row'} gap={1}>
            {COORDINATE_KEYS.map((key) => (
              <TextField
                key={key}
                label={translate(COORDINATE_LABELS[key])}
                type="number"
                size="small"
                value={coordinates[key] || ''}
                onChange={(event) => updateCoordinate(key, event.target.value)}
                slotProps={{ htmlInput: { min: 1, max: MAX_COORDINATES[key] } }}
              />
            ))}
          </Stack>

          {/* probe selector (only one unit is allowed) */}
          <Box>
            <Typography variant="subtitle2" paddingBottom={1}>
              {translate('EXPLORE_PLANET_DIALOG_SELECT_PROBE')}
            </Typography>

            {probesInThePlanet.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {translate('EXPLORE_PLANET_NO_PROBES_AVAILABLE')}
              </Typography>
            ) : (
              <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                {probesInThePlanet.map(({ unit, amount }) => {
                  const isSelected = unit.name === selectedProbeName

                  return (
                    <Paper
                      key={unit.name}
                      variant="outlined"
                      role="button"
                      aria-pressed={isSelected}
                      aria-label={translate(unit.name)}
                      onClick={() => setSelectedProbeName(unit.name)}
                      sx={(theme) => ({
                        cursor: 'pointer',
                        borderWidth: 2,
                        borderColor: isSelected ? theme.palette.primary.main : 'transparent'
                      })}
                    >
                      <UnitCard unit={unit} amount={amount} height={120} width={120} isAvailable />
                    </Paper>
                  )
                })}
              </Stack>
            )}
          </Box>

          <Alert severity="info">{translate('EXPLORE_PLANET_DIALOG_RULES')}</Alert>

          {/* fleet duration */}
          {fleetDuration > 0 && (
            <Stack direction={'row'} gap={1} alignItems={'center'}>
              <AlarmIcon fontSize="small" />
              <Typography variant="body2">
                {translate(
                  'EXPLORE_PLANET_DIALOG_DURATION',
                  formatTimer(millisToSeconds(fleetDuration))
                )}
              </Typography>
            </Stack>
          )}

          {validationError && <Alert severity="warning">{validationError}</Alert>}

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button
          variant="contained"
          disabled={isSendDisabled}
          onClick={sendExploreFleet}
          startIcon={
            isSending ? <CircularProgress size={16} color="inherit" /> : <TravelExploreIcon />
          }
        >
          {translate('EXPLORE_PLANET_DIALOG_SEND_BUTTON')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ExplorePlanetDialog
