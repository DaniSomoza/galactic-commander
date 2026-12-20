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

type Props = {
  player: PlayerType
  target: PlanetType
  initialOrigin?: string
  onClose: () => void
  onSent: (message: string) => void
}

export default function SendFleetDialog({ player, target, initialOrigin, onClose, onSent }: Props) {
  const { translate: t } = useTranslations()
  const { resources } = usePlayerResources()
  const { explorePlanetFleet, deployFleet, currentPlayerFleets, maxPlayerFleets } = useFleet()
  const destination = label(target.coordinates)
  const origins = player.units.filter(
    ({ planet, units }) =>
      label(planet.coordinates) !== destination &&
      units.some(({ unit, amount }) => unit.type === 'SPACESHIP' && amount > 0)
  )
  const [origin, setOrigin] = useState(() => {
    const preferred = initialOrigin ?? label(player.planets.principal.coordinates)
    return origins.some(({ planet }) => label(planet.coordinates) === preferred)
      ? preferred
      : origins.length
        ? label(origins[0].planet.coordinates)
        : ''
  })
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
  const source = origins.find(({ planet }) => label(planet.coordinates) === origin)
  const available =
    source?.units.filter(({ unit, amount }) => unit.type !== 'DEFENSE' && amount > 0) ?? []
  const selected = available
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
  const canDeploy = target.isExplored && hasShip
  const mission =
    canExplore && (!canDeploy || preference === 'explore') ? 'explore' : canDeploy ? 'deploy' : ''
  const exploring = mission === 'explore'
  const duration =
    source && hasShip ? getFleetDuration(source.planet, target, selected, player) : null
  function quantityError(value: string, max: number) {
    const n = Number(value)
    return !Number.isSafeInteger(n) || n < 0 || n > max
  }
  const invalid = available.some(({ unit, amount }) =>
    quantityError(amounts[unit.name] ?? '', amount)
  )
  const cargoLimit = Math.min(stock, capacity)
  const full = currentPlayerFleets >= maxPlayerFleets
  const disabled =
    sending ||
    !mission ||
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
            target.coordinates,
            executeTaskAt
          )
        : await deployFleet({
            fromPlanetCoordinates: source.planet.coordinates,
            toPlanetCoordinates: target.coordinates,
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
      aria-labelledby="deploy-title"
    >
      <DialogTitle id="deploy-title">{t('SEND_FLEET_TO_PLANET_BUTTON', destination)}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {!source ? (
            <Alert severity="info">{t('DEPLOY_NO_ORIGIN')}</Alert>
          ) : (
            <>
              <TextField
                select
                label={t('DEPLOY_FROM')}
                disabled={sending}
                value={label(source.planet.coordinates)}
                onChange={(event) => {
                  setPreference('explore')
                  setOrigin(event.target.value)
                  setAmounts({})
                  setCargo('')
                  setError('')
                }}
              >
                {origins.map(({ planet }) => (
                  <MenuItem key={label(planet.coordinates)} value={label(planet.coordinates)}>
                    {planet.name} · {label(planet.coordinates)}
                  </MenuItem>
                ))}
              </TextField>

              {(['SPACESHIP', 'TROOP'] as const).map((type) => {
                const rows = available.filter(({ unit }) => unit.type === type)
                if (!rows.length) {
                  return null
                }
                return (
                  <Stack key={type} spacing={1.5}>
                    <Typography variant="overline">
                      {t(type === 'SPACESHIP' ? 'DEPLOY_SHIPS' : 'NAV_BAR_TROOPS')}
                    </Typography>
                    {rows.map(({ unit, amount }) => (
                      <TextField
                        key={unit.name}
                        size="small"
                        type="number"
                        disabled={sending}
                        label={t(unit.name)}
                        value={amounts[unit.name] ?? ''}
                        placeholder="0"
                        error={quantityError(amounts[unit.name] ?? '', amount)}
                        slotProps={{ htmlInput: { min: 0, max: amount, step: 1 } }}
                        helperText={t('DEPLOY_AVAILABLE', amount)}
                        onChange={(event) =>
                          setAmounts({ ...amounts, [unit.name]: event.target.value })
                        }
                      />
                    ))}
                  </Stack>
                )
              })}
              <Divider />
              <TextField
                select
                label={t('FLEET_MISSION')}
                disabled={!mission || sending}
                value={mission}
                onChange={(event) => {
                  setPreference(event.target.value === 'explore' ? 'explore' : 'deploy')
                  setError('')
                }}
              >
                {canExplore && <MenuItem value="explore">{t('EXPLORE_FLEET_TYPE')}</MenuItem>}
                {canDeploy && <MenuItem value="deploy">{t('DEPLOY_FLEET_TYPE')}</MenuItem>}
              </TextField>
              <Typography variant="body2">
                {t(
                  exploring
                    ? 'EXPLORE_PLANET_DIALOG_RULES'
                    : mission === 'deploy'
                      ? 'DEPLOY_RULE'
                      : target.isExplored
                        ? 'FLEET_SELECT_UNITS'
                        : 'FLEET_UNEXPLORED'
                )}
              </Typography>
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
              {hasShip && !stranded && duration === null && (
                <Alert severity="error">{t('FLEET_ERROR_INVALID_FLEET_SPEED')}</Alert>
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={sending} onClick={onClose}>
          {t('EXPLORE_PLANET_DIALOG_CLOSE')}
        </Button>
        <Button disabled={disabled} onClick={send} variant="contained">
          {t('SEND_FLEET_LABEL')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
