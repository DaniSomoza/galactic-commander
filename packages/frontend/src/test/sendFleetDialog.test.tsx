import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import type { PlayerType } from 'game-api-microservice/src/types/Player'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import { TranslationsProvider } from '../store/TranslationContext'
import SendFleetDialog from '../components/dialogs/SendFleetDialog'

let currentPlayerFleets = 0
const explorePlanetFleet = vi.fn()
const transportFleet = vi.fn()
const attackFleet = vi.fn()
const colonizeFleet = vi.fn()
const deployFleet = vi.fn()
const conquestFleet = vi.fn()
vi.mock('../store/FleetContext', () => ({
  useFleet: () => ({
    explorePlanetFleet,
    deployFleet,
    transportFleet,
    attackFleet,
    colonizeFleet,
    conquestFleet,
    currentPlayerFleets,
    maxPlayerFleets: 1
  })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: { '1:1:1:1': 70 } })
}))

const origin = { name: 'Base', coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 } }
const target = {
  ownerId: null,
  isExplored: true,
  coordinates: { ...origin.coordinates, planet: 2 }
} as PlanetType
function quantity(name: string) {
  return screen.getByRole('spinbutton', { name })
}
function pick(name: string) {
  fireEvent.click(screen.getByAltText(name))
  return quantity(name)
}
function open(
  own = true,
  neutral = false,
  fighterSpeed = 0,
  maxPlanetsAllowed = 2,
  ownerId: string | null = null,
  isPrincipal = false,
  orbitCargo = 12
) {
  const player = {
    planets: { principal: own ? origin : target, colonies: own ? [origin] : [] },
    race: { maxPlanetsAllowed },
    perks: [],
    units: [
      {
        planet: { ...origin, isExplored: true, ownerId: neutral ? null : 'other', resources: 12 },
        units: [
          {
            amount: 2,
            unit: {
              name: 'Ship',
              type: 'SPACESHIP',
              stats: { speed: 5000, cargo: 50, troopsCapacity: 4, starFighterCapacity: 2 }
            }
          },
          {
            amount: 12,
            unit: {
              name: 'Troop',
              type: 'TROOP',
              stats: { cargo: 0, troopsCapacity: 0, starFighterCapacity: 0 }
            }
          },
          ...(neutral
            ? [
                {
                  amount: 3,
                  unit: {
                    name: 'Fighter',
                    type: 'SPACESHIP',
                    subtype: 'STAR_FIGHTER',
                    stats: {
                      speed: fighterSpeed,
                      cargo: 0,
                      troopsCapacity: 0,
                      starFighterCapacity: 0
                    }
                  }
                }
              ]
            : []),
          { amount: 1, unit: { name: 'Defense', type: 'DEFENSE' } }
        ]
      }
    ]
  } as unknown as PlayerType
  if (!own && neutral) {
    const stack = player.units[0]
    player.fleets = [
      {
        toPlanet: stack.planet,
        isStationed: true,
        resources: orbitCargo,
        units: stack.units.slice(0, 1)
      }
    ] as PlayerType['fleets']
    stack.units = stack.units.slice(1)
  }
  const onSent = vi.fn()
  render(
    <TranslationsProvider>
      <SendFleetDialog
        initialOrigin="1:1:1:1"
        target={{ ...target, ownerId, isPrincipal }}
        player={player}
        onClose={vi.fn()}
        onSent={onSent}
      />
    </TranslationsProvider>
  )
  return onSent
}
it('checks seats, cargo and stock before sending a mixed deployment', async () => {
  deployFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open()
  const submit = screen.getByRole('button', { name: 'Enviar flota' })
  expect(submit).toBeDisabled()
  expect(screen.queryByRole('spinbutton', { name: 'Ship' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Defense' })).not.toBeInTheDocument()
  const ships = pick('Ship')
  const troops = pick('Troop')
  const resources = quantity('Recursos')
  fireEvent.change(troops, { target: { value: '6' } })
  expect(submit).toBeDisabled()
  fireEvent.change(ships, { target: { value: '2' } })
  fireEvent.change(resources, { target: { value: '80' } })
  expect(submit).toBeDisabled()
  fireEvent.change(resources, { target: { value: '70' } })
  fireEvent.click(submit)
  expect(deployFleet).toHaveBeenCalledWith({
    fromPlanetCoordinates: origin.coordinates,
    toPlanetCoordinates: target.coordinates,
    resources: 70,
    fleetUnits: [
      { unitName: 'Ship', amount: 2 },
      { unitName: 'Troop', amount: 6 }
    ]
  })
  await waitFor(() => expect(sent).toHaveBeenCalled())
})
it('disables loading resources from a foreign garrison', () => {
  open(false)
  expect(screen.getByRole('spinbutton', { name: 'Recursos' })).toBeDisabled()
})

it('requires a future departure when scheduling a deployment', async () => {
  deployFleet.mockResolvedValue({ status: 'PENDING' })
  const sent = open()
  pick('Ship')
  fireEvent.click(screen.getByLabelText('Programar'))
  const date = screen.getByLabelText('Fecha de ejecución')
  const submit = screen.getByRole('button', { name: 'Enviar flota' })
  fireEvent.change(date, { target: { value: '2001-01-01T12:00' } })
  expect(submit).toBeDisabled()
  const future = '2099-01-01T12:00'
  fireEvent.change(date, { target: { value: future } })
  fireEvent.click(submit)
  expect(deployFleet).toHaveBeenLastCalledWith(
    expect.objectContaining({ executeTaskAt: new Date(future).getTime() })
  )
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.stringContaining('programado')))
})

it('blocks even a whole orbit departure when the only flight slot is occupied', () => {
  currentPlayerFleets = 1
  try {
    open(false, true)
    fireEvent.change(pick('Ship'), { target: { value: '2' } })
    expect(quantity('Recursos')).toHaveValue(12)
    expect(screen.getByText('No hay huecos de flota libres (1 / 1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar flota' })).toBeDisabled()
  } finally {
    currentPlayerFleets = 0
  }
})

it('limits departing cargo to the orbit balance and requires one berth per immobile fighter', () => {
  open(false, true)
  const ship = pick('Ship'),
    fighter = pick('Fighter'),
    cargo = quantity('Recursos')
  const submit = screen.getByRole('button', { name: 'Enviar flota' })
  fireEvent.change(ship, { target: { value: '1' } })
  fireEvent.change(fighter, { target: { value: '3' } })
  expect(submit).toBeDisabled()
  fireEvent.change(fighter, { target: { value: '2' } })
  fireEvent.change(cargo, { target: { value: '13' } })
  expect(submit).toBeDisabled()
  fireEvent.change(cargo, { target: { value: '12' } })
  expect(submit).toBeEnabled()
})

it('sends a whole orbit above its cargo limit and warns about the excess', async () => {
  open(false, true, 0, 2, null, false, 115)
  fireEvent.change(pick('Ship'), { target: { value: '2' } })
  expect(quantity('Recursos')).toHaveValue(100)
  expect(screen.getByText('15 recursos no caben y se quedarán en este planeta')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Enviar flota' }))
  await waitFor(() =>
    expect(deployFleet).toHaveBeenLastCalledWith(expect.objectContaining({ resources: 100 }))
  )
})

it('allows autonomous fighters alone and with partially available berths', () => {
  open(true, true, 50)
  const fighter = pick('Fighter')
  const submit = screen.getByRole('button', { name: 'Enviar flota' })
  fireEvent.change(fighter, { target: { value: '3' } })
  expect(submit).toBeEnabled()
  expect(screen.getByText(/3 en vuelo autónomo/)).toBeInTheDocument()
  pick('Ship')
  expect(submit).toBeEnabled()
  expect(screen.getByText(/1 en vuelo autónomo/)).toBeInTheDocument()
})

function openProbeFleet(explored = true, remote = false) {
  const station = {
    ...origin,
    name: 'Station',
    coordinates: { ...origin.coordinates, sector: 2 },
    isExplored: true,
    ownerId: null,
    resources: 0
  }
  const stats = { speed: 5000, cargo: 0, troopsCapacity: 0, starFighterCapacity: 0 }
  const units = [
    { unit: { name: 'Probe', type: 'SPACESHIP', subtype: 'PROBE', stats }, amount: 2 },
    { unit: { name: 'Cruiser', type: 'SPACESHIP', subtype: 'CRUISER', stats }, amount: 1 }
  ]
  const player = {
    planets: {
      principal: origin,
      colonies: [
        origin,
        {
          ...origin,
          isExplored: true,
          name: 'Empty',
          coordinates: { ...origin.coordinates, sector: 3 }
        }
      ]
    },
    race: { maxPlanetsAllowed: 5 },
    perks: [],
    units: [{ planet: origin, units }],
    fleets: [{ toPlanet: station, units, isStationed: true, resources: 0 }]
  } as unknown as PlayerType
  render(
    <TranslationsProvider>
      <SendFleetDialog
        player={player}
        target={{ ...target, isExplored: explored }}
        initialOrigin={remote ? '1:2:1:1' : undefined}
        onClose={vi.fn()}
        onSent={vi.fn()}
      />
    </TranslationsProvider>
  )
  fireEvent.click(screen.getByAltText('Probe'))
  const ship = screen.queryByRole('button', { name: 'Cruiser' })!

  return {
    ship,
    station,
    submit: screen.getByRole('button', { name: explored ? 'Enviar flota' : 'Enviar sonda' })
  }
}

it('only sends one probe to an unexplored destination', async () => {
  explorePlanetFleet.mockResolvedValue({ status: 'PROCESSED' })
  const { submit } = openProbeFleet(false)
  expect(
    screen.queryByRole('button', { name: 'Seleccionar todas las unidades' })
  ).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cruiser' })).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(screen.queryByRole('spinbutton', { name: 'Recursos' })).not.toBeInTheDocument()
  expect(screen.getByText('Espionaje con sonda')).toBeInTheDocument()
  fireEvent.click(submit)
  await waitFor(() =>
    expect(explorePlanetFleet).toHaveBeenCalledWith(
      [{ unitName: 'Probe', amount: 1 }],
      origin.coordinates,
      target.coordinates,
      undefined,
      false
    )
  )
})

it('sends an automatic exploration and explains how it works', async () => {
  explorePlanetFleet.mockResolvedValue({ status: 'PROCESSED' })
  const { ship, submit } = openProbeFleet()
  expect(screen.queryByText(/siguiente planeta sin explorar/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Exploración automática'))
  expect(screen.getByText(/siguiente planeta sin explorar/)).toBeInTheDocument()
  // only the explorations can be automatic
  fireEvent.click(ship)
  expect(screen.queryByLabelText('Exploración automática')).not.toBeInTheDocument()
  fireEvent.click(ship)
  fireEvent.click(submit)
  await waitFor(() =>
    expect(explorePlanetFleet).toHaveBeenLastCalledWith(
      [{ unitName: 'Probe', amount: 1 }],
      origin.coordinates,
      target.coordinates,
      undefined,
      true
    )
  )
})

it('offers both missions for a probe and switches to deployment for a mixed fleet', () => {
  const { ship } = openProbeFleet()
  expect(screen.getByText('Explorar planeta')).toBeInTheDocument()
  fireEvent.click(ship)
  expect(screen.getByText('Desplegar')).toBeInTheDocument()
  fireEvent.click(ship)
  fireEvent.mouseDown(screen.getByText('Explorar planeta'))
  fireEvent.click(screen.getByRole('option', { name: 'Desplegar' }))
  expect(screen.getByRole('spinbutton', { name: 'Recursos' })).toBeEnabled()
})

it('moves a single probe from the chosen remote garrison without exploring', async () => {
  deployFleet.mockResolvedValue({ status: 'PROCESSED' })
  const { station, submit } = openProbeFleet(true, true)
  expect(screen.getByText('Desplegar')).toBeInTheDocument()
  fireEvent.click(submit)
  await waitFor(() =>
    expect(deployFleet).toHaveBeenCalledWith(
      expect.objectContaining({
        fromPlanetCoordinates: station.coordinates,
        toPlanetCoordinates: target.coordinates,
        fleetUnits: [{ unitName: 'Probe', amount: 1 }]
      })
    )
  )
})

it('removes just one image and keeps the remaining quantities and capacity', () => {
  open()
  const ship = pick('Ship')
  fireEvent.change(ship, { target: { value: '2' } })
  pick('Troop')
  expect(screen.getByText('Tropas 1 / 8')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Troop' }))
  expect(screen.queryByRole('spinbutton', { name: 'Troop' })).not.toBeInTheDocument()
  expect(quantity('Ship')).toHaveValue(2)
  expect(screen.getByText('Tropas 0 / 8')).toBeInTheDocument()
})

it('keeps the colony as origin when choosing a destination thumbnail', async () => {
  deployFleet.mockResolvedValue({ status: 'PROCESSED' })
  const { station, submit } = openProbeFleet()
  fireEvent.click(screen.getByRole('button', { name: 'Destino Station · 1:2:1:1' }))
  fireEvent.change(quantity('Probe'), { target: { value: '2' } })
  fireEvent.click(submit)
  await waitFor(() =>
    expect(deployFleet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        fromPlanetCoordinates: origin.coordinates,
        toPlanetCoordinates: station.coordinates,
        fleetUnits: [{ unitName: 'Probe', amount: 2 }]
      })
    )
  )
})
it('lists unavailable missions without allowing invalid orders', () => {
  openProbeFleet(true, true)
  fireEvent.mouseDown(screen.getByRole('combobox'))
  expect(screen.getByRole('option', { name: /Espionaje/ })).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('option', { name: /Transportar/ })).not.toHaveAttribute(
    'aria-disabled',
    'true'
  )
  expect(screen.getByRole('option', { name: 'Desplegar' })).not.toHaveAttribute(
    'aria-disabled',
    'true'
  )
})

it('lists empty colonies and resets quantities when switching origins', () => {
  openProbeFleet()
  expect(screen.getAllByRole('button', { name: 'Origen Base · 1:1:1:1' })).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Destino Empty · 1:3:1:1' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Origen Empty · 1:3:1:1' }))
  expect(screen.getByRole('button', { name: 'Destino Empty · 1:3:1:1' })).toBeEnabled()
  expect(screen.getByText('No hay unidades móviles en este planeta.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Origen Station · 1:2:1:1' }))
  expect(screen.queryByRole('spinbutton', { name: 'Probe' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Probe' })).toHaveAttribute('aria-pressed', 'false')
})
it('updates the selected unit card and fleet cargo limit together', () => {
  open()
  fireEvent.change(pick('Ship'), { target: { value: '2' } })
  const selected = within(screen.getByRole('region', { name: 'Unidades seleccionadas' }))
  expect(selected.getByText('2')).toBeInTheDocument()
  expect(selected.getByText('Recursos 0 / 100')).toBeInTheDocument()
  expect(selected.getByAltText('Ship')).toHaveAttribute('width', '140px')
})

it('fills the fleet with mobile units and prevents departure when troops exceed seats', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Seleccionar todas las unidades' }))
  expect(quantity('Ship')).toHaveValue(2)
  expect(quantity('Troop')).toHaveValue(12)
  expect(screen.queryByRole('spinbutton', { name: 'Defense' })).not.toBeInTheDocument()
  expect(screen.getByText('Tropas 12 / 8')).toBeInTheDocument()
  const send = screen.getByRole('button', { name: 'Enviar flota' })
  expect(send).toBeDisabled()
  fireEvent.change(quantity('Troop'), { target: { value: '8' } })
  expect(send).toBeEnabled()
})

it('limits max cargo by ship capacity and stock, and updates the route summary', () => {
  open()
  pick('Ship')
  const maxCargo = screen.getByRole('button', { name: 'Máximo de Recursos' })
  fireEvent.click(maxCargo)
  expect(quantity('Recursos')).toHaveValue(50)
  fireEvent.click(screen.getByRole('button', { name: 'Máximo de Ship' }))
  expect(quantity('Ship')).toHaveValue(2)
  fireEvent.click(maxCargo)
  expect(quantity('Recursos')).toHaveValue(70)
  const summary = within(screen.getByRole('region', { name: 'Resumen de la flota' }))
  expect(summary.getByText('1:1:1:1')).toBeInTheDocument()
  expect(summary.getByText('1:1:1:2')).toBeInTheDocument()
  expect(summary.getByText(/Duración del viaje/)).toBeInTheDocument()
  expect(summary.getByText('2 × Ship')).toBeInTheDocument()
  expect(summary.getByText(/Recursos · 70/)).toBeInTheDocument()
})

it('requires troops only for colonization and keeps deployment available', () => {
  open()
  pick('Ship')
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  expect(screen.getByRole('option', { name: /Colonizar.*una tropa/ })).toHaveAttribute(
    'aria-disabled',
    'true'
  )
  expect(screen.getByRole('option', { name: 'Desplegar' })).not.toHaveAttribute(
    'aria-disabled',
    'true'
  )
})
it('sends a colonization order with the selected ships, troops and cargo', async () => {
  colonizeFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open()
  pick('Ship')
  pick('Troop')
  fireEvent.change(quantity('Recursos'), { target: { value: '40' } })
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  fireEvent.click(screen.getByRole('option', { name: /Colonizar/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Enviar flota' }))
  expect(colonizeFleet).toHaveBeenCalledWith(
    expect.objectContaining({
      resources: 40,
      fleetUnits: [
        { unitName: 'Ship', amount: 1 },
        { unitName: 'Troop', amount: 1 }
      ]
    })
  )
  await waitFor(() => expect(sent).toHaveBeenCalled())
})

it.each([
  { limit: 1, owner: null },
  { limit: 2, owner: 'other' }
])(
  'disables colonization for a full empire or occupied target ($limit, $owner)',
  ({ limit, owner }) => {
    open(true, false, 0, limit, owner)
    pick('Ship')
    pick('Troop')
    fireEvent.mouseDown(screen.getByText('Desplegar'))
    expect(screen.getByRole('option', { name: /Colonizar/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
  }
)

it('sends an attack without troops and keeps previously selected cargo', async () => {
  attackFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open()
  pick('Ship')
  fireEvent.change(quantity('Recursos'), { target: { value: '40' } })
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  expect(screen.queryByText('Recoger recursos')).toBeNull()
  fireEvent.click(screen.getByRole('option', { name: 'Atacar' }))
  expect(quantity('Recursos')).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Enviar flota' }))
  expect(attackFleet).toHaveBeenCalledWith(
    expect.objectContaining({ resources: 40, fleetUnits: [{ unitName: 'Ship', amount: 1 }] })
  )
  await waitFor(() => expect(sent).toHaveBeenCalled())
})

it('separates the transported cargo from the amount to deposit', async () => {
  transportFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open()
  pick('Ship')
  fireEvent.change(quantity('Recursos'), { target: { value: '40' } })
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  fireEvent.click(screen.getByRole('option', { name: 'Transportar recursos' }))
  const deposit = quantity('Recursos a depositar')
  const send = screen.getByRole('button', { name: 'Enviar flota' })
  fireEvent.change(deposit, { target: { value: '41' } })
  expect(send).toBeDisabled()
  fireEvent.change(deposit, { target: { value: '15' } })
  fireEvent.click(send)
  expect(transportFleet).toHaveBeenCalledWith(
    expect.objectContaining({ resources: 40, deposit: 15 })
  )
  await waitFor(() => expect(sent).toHaveBeenCalled())
})

it('sends a conquest without troops to an enemy planet and without free planet slots', async () => {
  conquestFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open(true, false, 0, 1, 'other')
  pick('Ship')
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  fireEvent.click(screen.getByRole('option', { name: 'Conquistar' }))
  expect(screen.getByText(/Las tropas solo hacen falta en la batalla final/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Enviar flota' }))
  expect(conquestFleet).toHaveBeenCalledWith(
    expect.objectContaining({
      toPlanetCoordinates: target.coordinates,
      fleetUnits: [{ unitName: 'Ship', amount: 1 }]
    })
  )
  await waitFor(() => expect(sent).toHaveBeenCalled())
})

it('starts a conquest with units already deployed on the planet', async () => {
  conquestFleet.mockResolvedValue({ status: 'PROCESSED' })
  open(false, true, 0, 2, 'other')
  pick('Ship')
  pick('Troop')
  for (const [name, value] of Object.entries(origin.coordinates)) {
    const field = { galaxy: 'Galaxia', sector: 'Sector', system: 'Sistema', planet: 'Planeta' }[
      name
    ]!
    fireEvent.change(quantity(field), { target: { value: String(value) } })
  }
  fireEvent.mouseDown(screen.getByRole('combobox'))
  fireEvent.click(screen.getByRole('option', { name: 'Conquistar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Enviar flota' }))
  await waitFor(() =>
    expect(conquestFleet).toHaveBeenCalledWith(
      expect.objectContaining({
        fromPlanetCoordinates: origin.coordinates,
        toPlanetCoordinates: origin.coordinates
      })
    )
  )
})

it('does not offer to conquer a principal planet', () => {
  open(true, false, 0, 2, 'other', true)
  pick('Ship')
  fireEvent.mouseDown(screen.getByText('Desplegar'))
  const option = screen.getByRole('option', { name: /^Conquistar/ })
  expect(option).toHaveTextContent(/principales no se pueden/)
  expect(option).toHaveAttribute('aria-disabled', 'true')
})
