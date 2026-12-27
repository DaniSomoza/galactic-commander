import isMobileFighter from 'game-engine/src/domain/fleets/isMobileFighter'
import mergeUnits from 'game-engine/src/domain/fleets/mergeUnits'
import splitFleet from 'game-engine/src/domain/fleets/splitFleet'
import getPlanetLimit from 'game-engine/src/domain/fleets/getPlanetLimit'
import FleetMaxButton from './FleetMaxButton'
import FleetPlanetsLabel from '../active-fleet/FleetPlanetsLabel'
import FleetPlanets from './FleetPlanets'
import FleetCoordinates from './FleetCoordinates'
import FleetUnitTile from './FleetUnitTile'
import { isValidCoordinates } from '../../utils/fleetCoordinates'
import { getGalaxy } from '../../endpoints/game/galaxyEndpoints'
import CloseIcon from '@mui/icons-material/Close'
import { Box, IconButton } from '@mui/material'
import FleetSection from './FleetSection'
import validFleetAmount from '../../utils/validFleetAmount'
import FleetSelection from './FleetSelection'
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
import isPlayerCapturedShip from '../../utils/isPlayerCapturedShip'
import { usePlayerResources } from '../../store/PlayerResourcesContext'
import { useFleet } from '../../store/FleetContext'
import label from '../../utils/formatPlanetCoordinates'
import translateFleetError from '../../utils/translateFleetError'
import formatTimer from '../../utils/formatTimer'

const missionLabels = {
  explore: {
    scheduled: 'EXPLORE_PLANET_SCHEDULED',
    sent: 'EXPLORE_PLANET_SUCCESS',
    rule: 'EXPLORE_PLANET_DIALOG_RULES'
  },
  deploy: { scheduled: 'DEPLOY_SCHEDULED', sent: 'DEPLOY_SENT', rule: 'DEPLOY_RULE' },
  transport: { scheduled: 'TRANSPORT_SCHEDULED', sent: 'TRANSPORT_SENT', rule: 'TRANSPORT_RULE' },
  attack: { scheduled: 'ATTACK_SCHEDULED', sent: 'ATTACK_SENT', rule: 'ATTACK_RULE' },
  colonize: { scheduled: 'COLONIZE_SCHEDULED', sent: 'COLONIZE_SENT', rule: 'COLONIZE_RULE' },
  conquest: { scheduled: 'CONQUEST_SCHEDULED', sent: 'CONQUEST_SENT', rule: 'CONQUEST_RULE' }
}
type Mission = keyof typeof missionLabels

function isMission(value: string): value is Mission {
  return Object.keys(missionLabels).includes(value)
}

const plannedMissions = ['FLEET_COUNTER', 'FLEET_PIRATE']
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
  const {
    explorePlanetFleet,
    deployFleet,
    transportFleet,
    attackFleet,
    colonizeFleet,
    conquestFleet,
    currentPlayerFleets,
    maxPlayerFleets
  } = useFleet()
  const [coordinates, setCoordinates] = useState(target.coordinates)
  const destination = label(coordinates)
  const [resolved, setResolved] = useState<PlanetType | null>()
  const valid = isValidCoordinates(coordinates)
  const [origin, setOrigin] = useState(initialOrigin ?? label(player.planets.principal.coordinates))
  const colonies = [player.planets.principal, ...player.planets.colonies]
  const fixed = new Map<string, PlanetType>()
  for (const colony of colonies) {
    fixed.set(label(colony.coordinates), colony)
  }
  const orbits = (player.fleets ?? []).filter((fleet) => fleet.isStationed)
  for (const fleet of orbits) {
    fixed.set(label(fleet.toPlanet.coordinates), fleet.toPlanet)
  }
  const origins = [...fixed.values()]
  for (const { planet, units } of player.units) {
    const key = label(planet.coordinates)
    if (!fixed.has(key) && units.some(({ amount }) => amount > 0)) {
      fixed.set(key, planet)
      if (units.some(isMobileFighter)) {
        origins.push(planet)
      }
    }
  }
  const destinations = [...fixed.values()]
  const known = destination === label(target.coordinates) ? target : fixed.get(destination)
  const planet =
    known ?? (resolved && label(resolved.coordinates) === destination ? resolved : undefined)
  useEffect(() => {
    if (!valid || known || destination === origin) {
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { galaxy, sector, system } = coordinates
        const response = await getGalaxy(galaxy, sector, system)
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
  }, [coordinates, destination, known, origin, valid])
  const [preference, setPreference] = useState<Mission>('explore')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [scheduled, setScheduled] = useState(false)
  const [automatic, setAutomatic] = useState(false)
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
  const [deposit, setDeposit] = useState('')
  const surface = player.units.find(({ planet }) => label(planet.coordinates) === origin)
  const orbit = orbits.find((fleet) => label(fleet.toPlanet.coordinates) === origin)
  const source = orbit
    ? { planet: orbit.toPlanet, units: mergeUnits(orbit.units, surface?.units ?? []) }
    : surface
  const local = origin === destination
  const home = colonies.find((p) => label(p.coordinates) === origin)
  const ready = !!planet && valid
  const probeOnly = ready && !planet.isExplored
  const [probe, setProbe] = useState('')
  const available =
    source?.units.filter(
      ({ unit, amount }) =>
        amount > 0 && unit.type !== 'DEFENSE' && (!probeOnly || unit.subtype === 'PROBE')
    ) ?? []
  function changeOrigin(next: PlanetType) {
    const address = label(next.coordinates)
    if (address === origin) {
      return
    }
    if (address === destination) {
      const previous = fixed.get(origin)
      if (previous) {
        changeDestination(previous.coordinates)
      }
    }
    setOrigin(address)
    setProbe('')
    setAmounts({})
    setCargo('')
    setDeposit('')
    setPreference('explore')
    setError('')
  }
  function changeDestination(next: PlanetType['coordinates']) {
    setProbe('')
    setCoordinates(next)
    setResolved(undefined)
    setError('')
  }
  function selectAll() {
    setError('')
    setAmounts(Object.fromEntries(available.map(({ unit, amount }) => [unit.name, String(amount)])))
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
  const chosen = probeOnly
    ? available.filter(({ unit }) => unit.name === probe)
    : Object.keys(amounts).flatMap((name) => available.filter(({ unit }) => unit.name === name))
  const selected = chosen
    .map(({ unit }) => ({ unit, amount: probeOnly ? 1 : Number(amounts[unit.name]) }))
    .filter(({ amount }) => amount > 0)
  const reuse = !!orbit && splitFleet(orbit.units, surface?.units ?? [], selected).reuse
  const canLoad = !!home || !!orbit
  const stock = home
    ? (resources[label(home.coordinates)] ?? Math.floor(home.resources ?? 0))
    : (orbit?.resources ?? 0)
  const capacity = getFleetResourceCapacity(selected, player.perks)
  // the whole orbit takes all the cargo that fits, and the excess stays on the planet
  const cargoValue = reuse ? String(Math.min(stock, capacity)) : cargo
  const cargoExcess = reuse ? Math.max(0, stock - capacity) : 0
  const load = probeOnly ? 0 : Number(cargoValue)
  const { carried, capacity: berths, flying, slowestSpeed } = getFighterTravel(selected)
  const stranded = slowestSpeed !== null && slowestSpeed <= 0
  const troops = getAmountOfTroops(selected)
  const seats = getFleetTroopsCapacity(selected)
  const hasShip = selected.some(({ unit }) => unit.type === 'SPACESHIP')
  const canExplore = !local && !!home && isValidExploreFleet(selected) && load === 0
  const canSend = planet?.isExplored && hasShip
  const canDeploy = canSend && !local
  const limit = getPlanetLimit(player)
  const occupied = planet?.ownerId != null
  const noSlots = player.planets.colonies.length >= limit
  const restriction = occupied
    ? 'COLONIZE_OCCUPIED'
    : noSlots
      ? 'COLONIZE_FULL'
      : troops < 1
        ? 'COLONIZE_TROOPS'
        : null
  const canColonize = canDeploy && !restriction
  const conquestRestriction = planet?.isPrincipal
    ? 'CONQUEST_PRINCIPAL'
    : colonies.some((colony) => label(colony.coordinates) === destination)
      ? 'CONQUEST_OWN'
      : null
  const canConquer = canSend && !conquestRestriction
  function selectedMission() {
    if (canSend && ['attack', 'transport', 'conquest'].includes(preference)) {
      return preference
    }
    if (local) {
      return canSend ? 'attack' : ''
    }
    if (preference === 'colonize' && canDeploy) {
      return 'colonize'
    }
    if (canExplore && (!canDeploy || preference === 'explore')) {
      return 'explore'
    }
    return canDeploy ? 'deploy' : ''
  }
  const mission = selectedMission()
  const colonizing = mission === 'colonize'
  const conquering = mission === 'conquest'
  const exploring = mission === 'explore'
  const duration =
    source && hasShip && valid
      ? getFleetDuration(source.planet, { coordinates }, selected, player)
      : null
  const invalid =
    !probeOnly &&
    (chosen.length !== Object.keys(amounts).length ||
      chosen.some(({ unit, amount }) => !validFleetAmount(amounts[unit.name], amount)))
  const cargoLimit = canLoad ? Math.max(0, Math.floor(Math.min(stock, capacity))) : 0
  const full = currentPlayerFleets >= maxPlayerFleets
  const disabled =
    sending ||
    !mission ||
    (colonizing && !canColonize) ||
    (conquering && !canConquer) ||
    (mission === 'transport' && (!deposit || !validFleetAmount(deposit, load, 0))) ||
    !ready ||
    !source ||
    invalidDate ||
    (full && !scheduled) ||
    invalid ||
    duration === null ||
    stranded ||
    troops > seats ||
    !validFleetAmount(cargoValue, cargoLimit, 0)
  async function send() {
    if (disabled || !source || !mission) {
      return
    }
    setSending(true)
    setError('')
    try {
      const fleetUnits = selected.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
      const sendMission = {
        attack: attackFleet,
        deploy: deployFleet,
        colonize: colonizeFleet,
        conquest: conquestFleet,
        transport: transportFleet
      }
      const task = exploring
        ? await explorePlanetFleet(
            fleetUnits,
            source.planet.coordinates,
            coordinates,
            executeTaskAt,
            automatic
          )
        : await sendMission[mission]({
            fromPlanetCoordinates: source.planet.coordinates,
            toPlanetCoordinates: coordinates,
            fleetUnits,
            resources: load,
            ...(mission === 'transport' ? { deposit: Number(deposit) } : {}),
            executeTaskAt
          })
      if (executeTaskAt && task.status === 'PENDING') {
        onSent(t(missionLabels[mission].scheduled, destination, formatTimestamp(executeTaskAt)))
      } else if (task.status === 'PROCESSED') {
        onSent(t(missionLabels[mission].sent, destination))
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
      sx={{
        '& .MuiDialog-paper': {
          m: { xs: 1, sm: 4 },
          width: { xs: 'calc(100% - 16px)', sm: '100%' }
        }
      }}
      maxWidth="md"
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
      <DialogContent dividers sx={{ p: 0 }}>
        <Stack divider={<Divider />}>
          <FleetSection title={t('FLEET_ORIGIN_TITLE')}>
            <FleetPlanets
              planets={origins}
              role="origin"
              selected={origin}
              disabled={sending}
              onSelect={changeOrigin}
            />
          </FleetSection>
          <FleetSection title={t('FLEET_DEST_TITLE')}>
            <Typography variant="body2" color="text.secondary">
              {t('FLEET_MANUAL')}
            </Typography>
            <FleetCoordinates
              coordinates={coordinates}
              disabled={sending}
              onChange={changeDestination}
            />

            <FleetPlanets
              planets={
                planet && ready && !fixed.has(destination)
                  ? [planet, ...destinations]
                  : destinations
              }
              role="destination"
              selected={destination}
              disabled={sending}
              onSelect={(p) => {
                if (label(p.coordinates) !== destination) {
                  changeDestination(p.coordinates)
                }
              }}
            />
            {valid &&
              destination !== origin &&
              !planet &&
              (resolved === null ? (
                <Alert severity="error">{t('FLEET_LOOKUP_FAILED')}</Alert>
              ) : (
                <Typography role="status" variant="body2">
                  {t('FLEET_CHECKING')}
                </Typography>
              ))}
            {!valid && <Alert severity="warning">{t('EXPLORE_PLANET_INVALID_COORDINATES')}</Alert>}
            {destination === origin && <Alert severity="info">{t('FLEET_SAME_PLANET')}</Alert>}
          </FleetSection>
          {ready && (
            <>
              <FleetSection title={t(probeOnly ? 'FLEET_SPY' : 'FLEET_AVAILABLE')}>
                {probeOnly && !home ? (
                  <Alert severity="info">{t('FLEET_PROBE_COLONY')}</Alert>
                ) : available.length === 0 ? (
                  <Alert severity="info">
                    {t(probeOnly ? 'EXPLORE_PLANET_NO_PROBES_AVAILABLE' : 'FLEET_EMPTY')}
                  </Alert>
                ) : (
                  <>
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        flexWrap: 'wrap'
                      }}
                    >
                      <Typography variant="body2" color="text.secondary">
                        {t(probeOnly ? 'EXPLORE_PLANET_DIALOG_SELECT_PROBE' : 'FLEET_SELECT_UNITS')}
                      </Typography>
                      {!probeOnly && (
                        <Button
                          variant="outlined"
                          size="small"
                          disabled={sending}
                          onClick={selectAll}
                        >
                          {t('FLEET_ALL')}
                        </Button>
                      )}
                    </Stack>
                    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                      {available.map(({ unit, amount }) => (
                        <FleetUnitTile
                          key={unit.name}
                          unit={unit}
                          amount={amount}
                          isCaptured={isPlayerCapturedShip(unit, player)}
                          selected={probeOnly ? probe === unit.name : unit.name in amounts}
                          disabled={sending}
                          onClick={() => {
                            if (probeOnly) {
                              setProbe(unit.name === probe ? '' : unit.name)
                              setError('')
                            } else {
                              toggle(unit.name)
                            }
                          }}
                        />
                      ))}
                    </Stack>
                  </>
                )}
              </FleetSection>
              {!probeOnly && (
                <>
                  <Divider />
                  <FleetSection title={t('FLEET_SELECTED')}>
                    {chosen.length > 0 ? (
                      <FleetSelection
                        chosen={chosen}
                        amounts={amounts}
                        player={player}
                        disabled={sending}
                        onRemove={toggle}
                        onAmount={(name, value) => setAmounts({ ...amounts, [name]: value })}
                      />
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {t('DEPLOY_PICK_SHIP')}
                      </Typography>
                    )}
                    <TextField
                      type="number"
                      size="small"
                      label={t('NAV_BAR_RESOURCES')}
                      disabled={!canLoad || reuse || exploring || sending}
                      value={cargoValue}
                      placeholder="0"
                      onChange={(event) => setCargo(event.target.value)}
                      error={!validFleetAmount(cargoValue, cargoLimit, 0)}
                      slotProps={{
                        input: {
                          startAdornment: (
                            <FleetMaxButton
                              name={t('NAV_BAR_RESOURCES')}
                              disabled={!canLoad || reuse || exploring || sending || invalid}
                              onClick={() => setCargo(String(cargoLimit))}
                            />
                          )
                        },
                        htmlInput: { min: 0, max: cargoLimit, step: 1 }
                      }}
                      helperText={
                        orbit
                          ? t('ORBIT_CARGO', stock)
                          : canLoad
                            ? t('DEPLOY_AVAILABLE', stock)
                            : t('DEPLOY_FOREIGN')
                      }
                    />
                    {cargoExcess > 0 && (
                      <Alert severity="warning">{t('ORBIT_CARGO_EXCESS', cargoExcess)}</Alert>
                    )}
                    {mission === 'transport' && (
                      <TextField
                        type="number"
                        size="small"
                        label={t('TRANSPORT_DEPOSIT')}
                        value={deposit}
                        onChange={(event) => setDeposit(event.target.value)}
                        disabled={sending}
                        error={!deposit || !validFleetAmount(deposit, load, 0)}
                        slotProps={{ htmlInput: { min: 0, max: load, step: 1 } }}
                      />
                    )}
                    <Stack
                      direction="row"
                      sx={{
                        flexWrap: 'wrap',
                        gap: 2,
                        p: 1.5,
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                        justifyContent: 'space-between',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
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
                    </Stack>
                  </FleetSection>
                  <Divider />
                  <FleetSection title={t('FLEET_MISSION')}>
                    <TextField
                      select
                      label={t('FLEET_MISSION')}
                      disabled={sending}
                      value={mission}
                      onChange={(event) => {
                        const value = event.target.value
                        if (isMission(value)) {
                          if (value === 'transport') {
                            setDeposit(String(load))
                          }
                          setPreference(value)
                        }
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
                      <MenuItem disabled={!canSend} value="transport">
                        {t('TRANSPORT_FLEET_TYPE')}
                      </MenuItem>
                      <MenuItem disabled={!canSend} value="attack">
                        {t('ATTACK_FLEET_TYPE')}
                      </MenuItem>
                      <MenuItem disabled={!canColonize} value="colonize">
                        {t('COLONIZE_FLEET_TYPE')}
                        <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
                          {restriction
                            ? t(restriction)
                            : t('COLONIZE_SLOTS', player.planets.colonies.length, limit)}
                        </Typography>
                      </MenuItem>
                      <MenuItem disabled={!canConquer} value="conquest">
                        {t('CONQUEST_FLEET_TYPE')}
                        {conquestRestriction && (
                          <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
                            {t(conquestRestriction)}
                          </Typography>
                        )}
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
                          mission
                            ? (colonizing && restriction) ||
                                (conquering && conquestRestriction) ||
                                missionLabels[mission].rule
                            : 'FLEET_UNEXPLORED'
                        )}
                      </Typography>
                    )}
                  </FleetSection>
                </>
              )}
              <Divider />
              <FleetSection title={t('FLEET_DEPARTURE')}>
                {exploring && (
                  <Box>
                    <FormControlLabel
                      control={
                        <Switch
                          disabled={sending}
                          checked={automatic}
                          onChange={(event) => setAutomatic(event.target.checked)}
                        />
                      }
                      label={t('AUTOMATIC_EXPLORATION')}
                    />
                    {automatic && (
                      <Typography variant="body2" color="text.secondary">
                        {t('AUTOMATIC_EXPLORATION_RULES')}
                      </Typography>
                    )}
                  </Box>
                )}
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
                      invalidDate
                        ? t('EXPLORE_PLANET_INVALID_SCHEDULE')
                        : t('DEPLOY_NO_RESERVATION')
                    }
                  />
                )}
                {full && (
                  <Alert severity="warning">
                    {t('EXPLORE_PLANET_NO_FLEETS_AVAILABLE', currentPlayerFleets, maxPlayerFleets)}
                  </Alert>
                )}
                {troops > seats && (
                  <Alert severity="error">{t('FLEET_ERROR_INVALID_AMOUNT_OF_TROOPS')}</Alert>
                )}
                {stranded && (
                  <Alert severity="error">{t('FLEET_ERROR_INVALID_AMOUNT_OF_STAR_FIGHTERS')}</Alert>
                )}
                {valid && origin !== destination && hasShip && !stranded && duration === null && (
                  <Alert severity="error">{t('FLEET_ERROR_INVALID_FLEET_SPEED')}</Alert>
                )}
                {source && planet && duration !== null && !invalid && (
                  <Stack
                    component="section"
                    aria-label={t('FLEET_SUMMARY')}
                    direction={{ xs: 'column', sm: 'row' }}
                    sx={{
                      gap: 2,
                      alignItems: 'center',
                      bgcolor: 'action.hover',
                      borderRadius: 2,
                      p: 2
                    }}
                  >
                    <FleetPlanetsLabel fromPlanet={source.planet} toPlanet={planet} size={72} />
                    <Stack spacing={0.5} sx={{ flex: 2, fontVariantNumeric: 'tabular-nums' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {t('EXPLORE_PLANET_DIALOG_DURATION', formatTimer(duration / 1000))}
                      </Typography>
                      <Typography variant="body2">
                        {t(
                          'FLEET_TOTAL',
                          selected.reduce((sum, item) => sum + item.amount, 0),
                          load
                        )}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {selected
                          .map(({ amount, unit }) => amount + ' × ' + t(unit.name))
                          .join(' · ')}
                      </Typography>
                    </Stack>
                  </Stack>
                )}
                {error && <Alert severity="error">{error}</Alert>}
              </FleetSection>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button disabled={disabled} onClick={send} variant="contained">
          {t(probeOnly ? 'EXPLORE_PLANET_DIALOG_SEND_BUTTON' : 'SEND_FLEET_LABEL')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
