import FleetPlanets from './FleetPlanets'
import FleetCoordinates from './FleetCoordinates'
import FleetUnitTile from './FleetUnitTile'
import { isValidCoordinates } from '../../utils/fleetCoordinates'
import { getGalaxy } from '../../endpoints/game/galaxyEndpoints'
import CloseIcon from '@mui/icons-material/Close'
import { IconButton } from '@mui/material'
import getImage from '../../utils/getImage'
import isValidExploreFleet from 'game-engine/src/domain/fleets/isValidExploreFleet'
import { useEffect, useState } from 'react'
import getDefaultScheduleDate from '../../utils/getDefaultScheduleDate'
import formatTimestamp from '../../utils/formatTimestamp'
import {
  Switch,
  FormControlLabel,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { PlayerType } from 'game-api-microservice/src/types/Player'
import getFighterTravel from 'game-engine/src/domain/fleets/getFighterTravel'
import getFleetDuration from 'game-engine/src/domain/fleets/getFleetDuration'
import getFleetResourceCapacity from 'game-engine/src/domain/fleets/getFleetResourceCapacity'
import getFleetTroopsCapacity from 'game-engine/src/domain/fleets/getFleetTroopsCapacity'
import getAmountOfTroops from 'game-engine/src/domain/fleets/getAmountOfTroops'
import { useTranslations } from '../../store/TranslationContext'
import { usePlayerResources } from '../../store/PlayerResourcesContext'
import { useFleet } from '../../store/FleetContext'
import label from '../../utils/formatPlanetCoordinates'
import translateFleetError from '../../utils/translateFleetError'
import formatTimer from '../../utils/formatTimer'

const plannedMissions = [
  'FLEET_TRANSPORT',
  'FLEET_COLLECT',
  'FLEET_COLONIZE',
  'FLEET_ATTACK',
  'FLEET_CONQUER',
  'FLEET_COUNTER',
  'FLEET_PIRATE'
]
type Props = {
  player: PlayerType
  target: PlanetType
  initialOrigin?: string
  universeName?: string
  onClose: () => void
  onSent: (message: string) => void
}

export default function SendFleetDialog({
  player,
  target,
  initialOrigin,
  universeName,
  onClose,
  onSent
}: Props) {
  const { translate: t } = useTranslations()
  const { resources } = usePlayerResources()
  const { explorePlanetFleet, deployFleet, currentPlayerFleets, maxPlayerFleets } = useFleet()
  const [coordinates, setCoordinates] = useState(target.coordinates)
  const destination = label(coordinates)
  const [resolved, setResolved] = useState<PlanetType | null>()
  const valid = isValidCoordinates(coordinates)
  const origin = initialOrigin ?? label(player.planets.principal.coordinates)
  const destinations = player.units
    .filter(
      ({ planet, units }) =>
        label(planet.coordinates) !== origin && units.some(({ amount }) => amount > 0)
    )
    .map(({ planet }) => planet)
  const known =
    destination === label(target.coordinates)
      ? target
      : destinations.find((p) => label(p.coordinates) === destination)
  const planet =
    known ?? (resolved && label(resolved.coordinates) === destination ? resolved : undefined)
  useEffect(() => {
    if (!valid || !universeName || known || destination === origin) {
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { galaxy, sector, system } = coordinates
        const response = await getGalaxy(galaxy, sector, system, universeName)
        if (active) {
          setResolved(
            response.data.planets.find((p) => label(p.coordinates) === destination) ?? null
          )
        }
      } catch {
        if (active) {
          setResolved(null)
        }
      }
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [coordinates, destination, known, origin, universeName, valid])
  const [preference, setPreference] = useState<'explore' | 'deploy'>('explore')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [scheduled, setScheduled] = useState(false)
  const [date, setDate] = useState(getDefaultScheduleDate)
  const executeTaskAt = scheduled ? new Date(date).getTime() : undefined
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!scheduled) {
      return
    }
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [scheduled])
  const invalidDate = scheduled && (!executeTaskAt || executeTaskAt <= now)
  const [cargo, setCargo] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const source = player.units.find(
    ({ planet, units }) =>
      label(planet.coordinates) === origin &&
      units.some(({ unit, amount }) => unit.type === 'SPACESHIP' && amount > 0)
  )
  const available =
    source?.units.filter(({ unit, amount }) => unit.type !== 'DEFENSE' && amount > 0) ?? []
  function changeDestination(next: PlanetType['coordinates']) {
    setCoordinates(next)
    setResolved(undefined)
    setError('')
  }
  function toggle(name: string) {
    setError('')
    setAmounts((previous) => {
      const next = { ...previous }
      if (name in next) {
        delete next[name]
      } else {
        next[name] = '1'
      }
      return next
    })
  }
  const chosen = Object.keys(amounts).flatMap((name) =>
    available.filter(({ unit }) => unit.name === name)
  )
  const selected = chosen
    .map(({ unit }) => ({ unit, amount: Number(amounts[unit.name] || 0) }))
    .filter(({ amount }) => amount > 0)
  const home = player.planets.colonies.find(
    (p) => source && label(p.coordinates) === label(source.planet.coordinates)
  )
  const neutral = source?.planet.isExplored && source.planet.ownerId === null
  const canLoad = !!home || neutral
  const stock = home
    ? (resources[label(home.coordinates)] ?? Math.floor(home.resources))
    : Math.floor(source?.planet.resources ?? 0)
  const load = Number(cargo)
  const { carried, capacity: berths, flying, slowestSpeed } = getFighterTravel(selected)
  const stranded = slowestSpeed !== null && slowestSpeed <= 0
  const troops = getAmountOfTroops(selected)
  const seats = getFleetTroopsCapacity(selected)
  const capacity = getFleetResourceCapacity(selected, player.perks)
  const hasShip = selected.some(({ unit }) => unit.type === 'SPACESHIP')
  const canExplore = !!home && isValidExploreFleet(selected) && load === 0
  const canDeploy = planet?.isExplored && hasShip
  const mission =
    canExplore && (!canDeploy || preference === 'explore') ? 'explore' : canDeploy ? 'deploy' : ''
  const exploring = mission === 'explore'
  const duration =
    source && hasShip && valid && origin !== destination
      ? getFleetDuration(source.planet, { coordinates }, selected, player)
      : null
  function quantityError(value: string, max: number) {
    const n = Number(value)
    return !Number.isSafeInteger(n) || n < 0 || n > max
  }
  const invalid =
    chosen.length !== Object.keys(amounts).length ||
    chosen.some(
      ({ unit, amount }) =>
        Number(amounts[unit.name]) < 1 || quantityError(amounts[unit.name], amount)
    )
  const cargoLimit = Math.min(stock, capacity)
  const full = currentPlayerFleets >= maxPlayerFleets
  const disabled =
    sending ||
    !mission ||
    !planet ||
    !valid ||
    origin === destination ||
    !source ||
    invalidDate ||
    (full && !scheduled) ||
    invalid ||
    duration === null ||
    stranded ||
    troops > seats ||
    quantityError(cargo, cargoLimit)
  async function send() {
    if (disabled || !source) {
      return
    }
    setSending(true)
    setError('')
    try {
      const fleetUnits = selected.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
      const task = exploring
        ? await explorePlanetFleet(
            fleetUnits,
            source.planet.coordinates,
            coordinates,
            executeTaskAt
          )
        : await deployFleet({
            fromPlanetCoordinates: source.planet.coordinates,
            toPlanetCoordinates: coordinates,
            fleetUnits,
            resources: load,
            executeTaskAt
          })
      if (executeTaskAt && task.status === 'PENDING') {
        onSent(
          t(
            exploring ? 'EXPLORE_PLANET_SCHEDULED' : 'DEPLOY_SCHEDULED',
            destination,
            formatTimestamp(executeTaskAt)
          )
        )
      } else if (task.status === 'PROCESSED') {
        onSent(t(exploring ? 'EXPLORE_PLANET_SUCCESS' : 'DEPLOY_SENT', destination))
      } else {
        setError(translateFleetError(task.errorDetails || '', t) || t('DEPLOY_FAILED'))
      }
    } catch {
      setError(t('DEPLOY_FAILED'))
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={sending ? undefined : onClose}
      aria-labelledby="send-title"
    >
      <DialogTitle id="send-title" sx={{ pr: 6 }}>
        {t('SEND_FLEET_TO_PLANET_BUTTON', destination)}
      </DialogTitle>
      <IconButton
        aria-label={t('EXPLORE_PLANET_DIALOG_CLOSE')}
        disabled={sending}
        onClick={onClose}
        sx={{ position: 'absolute', right: 8, top: 8 }}
      >
        <CloseIcon />
      </IconButton>
      <DialogContent dividers>
        <Stack spacing={2}>
          {!source ? (
            <Alert severity="info">{t('DEPLOY_NO_ORIGIN')}</Alert>
          ) : (
            <>
              <FleetPlanets
                origin={source.planet}
                destinations={destinations}
                destination={destination}
                disabled={sending}
                onSelect={(planet) => changeDestination(planet.coordinates)}
              />
              <FleetCoordinates
                coordinates={coordinates}
                disabled={sending}
                onChange={changeDestination}
              />
              {valid &&
                destination !== origin &&
                !planet &&
                (resolved === null || !universeName ? (
                  <Alert severity="error">{t('FLEET_LOOKUP_FAILED')}</Alert>
                ) : (
                  <Typography role="status" variant="body2">
                    {t('FLEET_CHECKING')}
                  </Typography>
                ))}
              {!valid && (
                <Alert severity="warning">{t('EXPLORE_PLANET_INVALID_COORDINATES')}</Alert>
              )}
              {destination === origin && <Alert severity="warning">{t('FLEET_SAME_PLANET')}</Alert>}
              <Typography variant="subtitle2">{t('FLEET_SELECT_UNITS')}</Typography>
              <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                {available.map(({ unit, amount }) => (
                  <FleetUnitTile
                    key={unit.name}
                    unit={unit}
                    amount={amount}
                    selected={unit.name in amounts}
                    disabled={sending}
                    onClick={() => toggle(unit.name)}
                  />
                ))}
              </Stack>
              {chosen.length > 0 && (
                <Stack spacing={1.5}>
                  <Typography variant="subtitle2">{t('FLEET_SELECTED')}</Typography>
                  {chosen.map(({ unit, amount }) => (
                    <Stack
                      key={unit.name}
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        gap: 1,
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: '80px minmax(0,1fr) auto',
                          sm: '80px minmax(0,1fr) 100px auto'
                        },
                        '& > img': { gridRow: { xs: 'span 2', sm: 'auto' } },
                        '& > button': { gridColumn: { xs: 3, sm: 4 }, gridRow: 1 },
                        '& > .MuiTextField-root': { gridColumn: { xs: '2 / 4', sm: '3 / 4' } },
                        borderBottom: 1,
                        borderColor: 'divider',
                        pb: 1
                      }}
                    >
                      <img
                        src={getImage(unit.name)}
                        alt=""
                        width={80}
                        height={80}
                        style={{ borderRadius: 8 }}
                      />
                      <Stack sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {t(unit.name)}
                        </Typography>
                        <Typography color="text.secondary" variant="caption">
                          {t('DEPLOY_AVAILABLE', amount)}
                        </Typography>
                      </Stack>
                      <TextField
                        sx={{ width: '100%', '& input': { fontSize: 14, py: 0.75 } }}
                        size="small"
                        type="number"
                        disabled={sending}
                        label={t('FLEET_QUANTITY')}
                        value={amounts[unit.name]}
                        error={
                          Number(amounts[unit.name]) < 1 ||
                          quantityError(amounts[unit.name], amount)
                        }
                        slotProps={{
                          htmlInput: { 'aria-label': t(unit.name), min: 1, max: amount, step: 1 }
                        }}

                        onChange={(event) =>
                          setAmounts({ ...amounts, [unit.name]: event.target.value })
                        }
                      />
                      <IconButton
                        disabled={sending}
                        aria-label={t('FLEET_REMOVE', t(unit.name))}
                        onClick={() => toggle(unit.name)}
                      >
                        <CloseIcon />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>
              )}
              <Divider />
              <TextField
                select
                label={t('FLEET_MISSION')}
                disabled={sending}
                value={mission}
                onChange={(event) => {
                  setPreference(event.target.value === 'explore' ? 'explore' : 'deploy')
                  setError('')
                }}
              >
                <MenuItem disabled={!canExplore} value="explore">
                  <span>{t('EXPLORE_FLEET_TYPE')}</span>
                  <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
                    {t('FLEET_SPY')}
                  </Typography>
                </MenuItem>
                <MenuItem disabled={!canDeploy} value="deploy">
                  {t('DEPLOY_FLEET_TYPE')}
                </MenuItem>
                {plannedMissions.map((key) => (
                  <MenuItem key={key} value={key} disabled>
                    {t(key)}
                    <Typography variant="caption" sx={{ ml: 'auto', pl: 2 }}>
                      {t('FLEET_PLANNED')}
                    </Typography>
                  </MenuItem>
                ))}
              </TextField>
              {hasShip && planet && (
                <Typography variant="body2">
                  {t(
                    exploring
                      ? 'EXPLORE_PLANET_DIALOG_RULES'
                      : mission === 'deploy'
                        ? 'DEPLOY_RULE'
                        : 'FLEET_UNEXPLORED'
                  )}
                </Typography>
              )}
              <TextField
                type="number"
                size="small"
                label={t('NAV_BAR_RESOURCES')}
                disabled={!canLoad || exploring || sending}
                value={cargo}
                placeholder="0"
                onChange={(event) => setCargo(event.target.value)}
                error={quantityError(cargo, cargoLimit)}
                slotProps={{ htmlInput: { min: 0, max: cargoLimit, step: 1 } }}
                helperText={canLoad ? t('DEPLOY_AVAILABLE', stock) : t('DEPLOY_FOREIGN')}
              />
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
                <Typography color={stranded ? 'error' : 'text.primary'}>
                  {t('DEPLOY_FIGHTERS')} {carried} / {berths}
                  {flying > 0 && !stranded && ' · ' + t('DEPLOY_FLYING', flying)}
                </Typography>
                <Typography color={troops > seats ? 'error' : 'text.primary'}>
                  {t('NAV_BAR_TROOPS')} {troops} / {seats}
                </Typography>
                <Typography color={load > capacity ? 'error' : 'text.primary'}>
                  {t('NAV_BAR_RESOURCES')} {load} / {capacity}
                </Typography>
                {duration !== null && (
                  <Typography>
                    {t('EXPLORE_PLANET_DIALOG_DURATION', formatTimer(duration / 1000))}
                  </Typography>
                )}
              </Stack>
              <FormControlLabel
                control={
                  <Switch
                    disabled={sending}
                    checked={scheduled}
                    onChange={(event) => setScheduled(event.target.checked)}
                  />
                }
                label={t('EXPLORE_PLANET_DIALOG_SCHEDULE')}
              />
              {scheduled && (
                <TextField
                  type="datetime-local"
                  disabled={sending}
                  label={t('EXPLORE_PLANET_DIALOG_SCHEDULE_DATE')}
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  error={invalidDate}
                  helperText={
                    invalidDate ? t('EXPLORE_PLANET_INVALID_SCHEDULE') : t('DEPLOY_NO_RESERVATION')
                  }
                />
              )}
              {full && (
                <Alert severity="warning">
                  {t('EXPLORE_PLANET_NO_FLEETS_AVAILABLE', currentPlayerFleets, maxPlayerFleets)}
                </Alert>
              )}
              {!hasShip && <Typography variant="body2">{t('DEPLOY_PICK_SHIP')}</Typography>}
              {stranded && (
                <Alert severity="error">{t('FLEET_ERROR_INVALID_AMOUNT_OF_STAR_FIGHTERS')}</Alert>
              )}
              {valid && origin !== destination && hasShip && !stranded && duration === null && (
                <Alert severity="error">{t('FLEET_ERROR_INVALID_FLEET_SPEED')}</Alert>
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={disabled} onClick={send} variant="contained">
          {t('SEND_FLEET_LABEL')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
