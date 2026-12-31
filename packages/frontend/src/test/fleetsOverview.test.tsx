import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { vi } from 'vitest'
import { TranslationsProvider } from '../store/TranslationContext'
import FleetsOverview from '../components/fleets-overview/FleetsOverview'
import { getIncomingFleets } from '../endpoints/game/fleetsEndpoints'

const home = {
  name: 'Base',
  isExplored: true,
  imgUrl: '/base.png',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 }
}
const away = { ...home, name: 'Station', coordinates: { ...home.coordinates, sector: 2 } }
const target = { ...home, name: 'Target', coordinates: { ...home.coordinates, planet: 3 } }
const probe = {
  type: 'SPACESHIP',
  name: 'Probe',
  subtype: 'PROBE',
  imgUrl: '/probe.png',
  stats: { speed: 5000, cargo: 0, troopsCapacity: 0, starFighterCapacity: 0 }
}
const fighter = { ...probe, name: 'Fighter', subtype: 'STAR_FIGHTER' }
const troop = { ...probe, type: 'TROOP', name: 'Trooper', subtype: 'TROOP' }
const units = [{ amount: 1, unit: probe }]
const surface = [
  { planet: home, units },
  { planet: target, units: [{ unit: fighter, amount: 2 }] }
]
const future = Date.now() + 3_600_000
const flight = {
  taskId: 'flight-task',
  fleetType: 'TRANSPORT_FLEET_TYPE',
  isReturning: false,
  isStationed: false,
  fromPlanet: home,
  toPlanet: away,
  units: [{ amount: 4, unit: probe }],
  resources: 1500,
  deposit: 1000,
  startedAt: Date.now(),
  arriveAt: future
}
const incoming = [
  {
    fleetId: 'enemy-fleet',
    direction: 'incoming',
    username: 'raider',
    isAllied: false,
    fleetType: 'ATTACK_FLEET_TYPE',
    isReturning: false,
    fromPlanet: target,
    toPlanet: home,
    startedAt: Date.now(),
    arriveAt: future,
    units: [{ amount: 7, unit: probe }],
    invisibleUnits: 2
  },
  {
    fleetId: 'allied-fleet',
    direction: 'incoming',
    username: 'friend',
    allianceName: 'Orion',
    isAllied: true,
    fleetType: 'DEPLOY_FLEET_TYPE',
    isReturning: false,
    fromPlanet: target,
    toPlanet: away,
    startedAt: Date.now(),
    arriveAt: future,
    units: [{ amount: 3, unit: troop }],
    invisibleUnits: 0,
    resources: 800
  }
]

incoming.push({
  fleetId: 'leaving-fleet',
  direction: 'outgoing',
  username: 'scout',
  isAllied: false,
  fleetType: 'EXPLORE_FLEET_TYPE',
  isReturning: false,
  fromPlanet: away,
  toPlanet: target,
  startedAt: Date.now(),
  arriveAt: future,
  units: [{ amount: 1, unit: probe }],
  invisibleUnits: 0
})

const foreignUnits = [
  {
    id: 'enemy-orbit',
    username: 'raider',
    isAllied: false,
    isOrbit: true,
    planet: home,
    units: [
      { amount: 5, unit: probe },
      { amount: 3, unit: { ...probe, type: 'DEFENSE', name: 'Cannon' } }
    ],
    invisibleUnits: 1
  },
  {
    id: 'allied-surface',
    username: 'friend',
    allianceName: 'Orion',
    isAllied: true,
    isOrbit: false,
    planet: away,
    units: [{ amount: 9, unit: troop }],
    invisibleUnits: 0
  }
]

// an ally of the owner that has not explored the planet only receives its coordinates
const conquests = [
  {
    conqueror: 'raider',
    allianceName: 'Pirates',
    endsAt: future,
    planet: { isExplored: false, imgUrl: '/hidden.png', coordinates: target.coordinates }
  }
]

// stable, as the real loadPlayer (useCallback)
const loadPlayer = vi.fn(async () => undefined)

vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    selectedPlanet: home,
    loadPlayer,
    player: {
      planets: { principal: home, colonies: [home] },
      race: { maxPlanetsAllowed: 5 },
      perks: [],
      ...army
    }
  })
}))
const allUnits = {
  units: surface,
  fleets: [{ isStationed: true, toPlanet: away, units, resources: 250 }, flight]
}
let army: object = allUnits
const stopExploration = vi.fn()
let fleets: object[] = [flight]
beforeEach(() => {
  army = allUnits
  fleets = [flight]
})
vi.mock('../store/FleetContext', () => ({
  useFleet: () => ({ fleets, stopExploration, currentPlayerFleets: 1, maxPlayerFleets: 2 })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: {} })
}))
vi.mock('../endpoints/game/fleetsEndpoints', () => ({
  getIncomingFleets: vi.fn(async () => ({ data: { fleets: incoming, foreignUnits, conquests } }))
}))
vi.mock('../endpoints/game/galaxyEndpoints', () => ({
  getGalaxy: async () => ({ data: { planets: [target] } })
}))

function renderOverview(isVisible = true, isFleetsSection = false) {
  render(
    <TranslationsProvider>
      <FleetsOverview isVisible={isVisible} isFleetsSection={isFleetsSection} />
    </TranslationsProvider>
  )
}

function section(name: RegExp) {
  return within(screen.getByRole('region', { name }))
}

// A fleet of the overview, found by an element of its summary (collapsed details stay in the DOM).
function fleetItem(element: HTMLElement) {
  return within(element.closest<HTMLElement>('.MuiAccordion-root')!)
}

it('shows own flights with their route, countdown and cargo', () => {
  renderOverview()
  const flights = section(/Flotas en vuelo \(1\)/)
  expect(flights.getByText('Transportar recursos')).toBeInTheDocument()
  expect(flights.getByAltText('Base')).toBeInTheDocument()
  expect(flights.getByAltText('Station')).toBeInTheDocument()
  expect(flights.getByText(/^(00:59:5\d|01:00:00)$/)).toBeInTheDocument()
  fireEvent.click(flights.getByText('Transportar recursos'))
  expect(flights.getByText(/^1\.?500$/)).toBeInTheDocument()
  expect(flights.getByText('Recursos a depositar')).toBeInTheDocument()
  expect(flights.getByAltText('Probe')).toBeInTheDocument()
})

it('lists deployments on other planets and moves them from their planet', () => {
  renderOverview()
  const deployed = section(/Unidades desplegadas en otros planetas \(2\)/)
  // the home garrison is not a deployment
  expect(deployed.queryByText('1:1:1:1')).not.toBeInTheDocument()
  const [orbit, landed] = deployed.getAllByTestId('deployed-units').map((card) => within(card))
  expect(orbit.getByText('Órbita')).toBeInTheDocument()
  expect(landed.getByText('Superficie')).toBeInTheDocument()
  // the units and the cargo are shown on demand
  expect(orbit.queryByText('250')).not.toBeInTheDocument()
  fireEvent.click(orbit.getByRole('button', { name: 'Ver las unidades en Station' }))
  expect(orbit.getByText('250')).toBeInTheDocument()
  expect(orbit.getByAltText('Probe')).toBeInTheDocument()

  fireEvent.click(deployed.getByRole('button', { name: 'Mover unidades desde 1:2:1:1' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Origen Station · 1:2:1:1' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  expect(dialog.getByRole('button', { name: 'Destino Base · 1:1:1:1' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
})

it('keeps refreshing the player in the sections that do not show it', async () => {
  vi.useFakeTimers()
  try {
    loadPlayer.mockClear()
    renderOverview(false)
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(loadPlayer).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  } finally {
    vi.useRealTimers()
  }
})

it('moves mobile fighters from a foreign surface without an orbit', () => {
  renderOverview()
  const deployed = section(/Unidades desplegadas/)
  fireEvent.click(deployed.getByRole('button', { name: 'Mover unidades desde 1:1:1:3' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Origen Target · 1:1:1:3' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  fireEvent.click(dialog.getByAltText('Fighter'))
  expect(dialog.getByRole('button', { name: 'Enviar flota' })).toBeEnabled()
  expect(dialog.getByRole('spinbutton', { name: 'Recursos' })).toBeDisabled()
})

it('shows hostile fleets without hidden data and allied fleets with their cargo', async () => {
  renderOverview()
  await screen.findByRole('region', { name: /Flotas entrantes \(2\)/ })
  const incomingSection = section(/Flotas entrantes/)

  // the relation and the sender are in the tooltip of the mission label
  const hostileLabel = incomingSection.getByLabelText('Hostil · raider')
  expect(within(hostileLabel).getByText('Atacar')).toHaveStyle({ color: 'rgb(211, 47, 47)' })
  const hostile = fleetItem(hostileLabel)
  expect(hostile.getByText('raider')).toHaveStyle({ color: 'rgb(211, 47, 47)' })
  expect(hostile.getAllByTestId('unknown-unit-card')).toHaveLength(2)
  expect(hostile.getAllByText('Unidad camuflada')).toHaveLength(2)
  expect(hostile.getAllByText('???')).toHaveLength(2)
  expect(hostile.getByAltText('Probe')).toBeInTheDocument()
  expect(hostile.queryByText('Recursos')).not.toBeInTheDocument()

  const alliedLabel = incomingSection.getByLabelText('Aliada · friend [Orion]')
  expect(within(alliedLabel).getByText('Desplegar')).toHaveStyle({ color: 'rgb(46, 125, 50)' })
  const allied = fleetItem(alliedLabel)
  expect(allied.getByText('friend [Orion]')).toHaveStyle({ color: 'rgb(46, 125, 50)' })
  expect(allied.queryByTestId('unknown-unit-card')).not.toBeInTheDocument()
  expect(allied.getByText('Recursos')).toBeInTheDocument()
  expect(allied.getByText('800')).toBeInTheDocument()
})

it('shows the units of other players on watched planets with their relation', async () => {
  renderOverview()
  await screen.findByRole('region', { name: /Unidades de otros jugadores en tus planetas/ })
  const foreignSection = section(/Unidades de otros jugadores/)
  const [hostile, allied] = foreignSection
    .getAllByTestId('foreign-units')
    .map((card) => within(card))

  const hostileLabel = hostile.getByLabelText('Hostil · raider')
  expect(within(hostileLabel).getByText('Órbita')).toHaveStyle({ color: 'rgb(211, 47, 47)' })
  fireEvent.click(hostile.getByRole('button', { name: 'Ver las unidades en Base' }))
  expect(hostile.getByText('raider')).toHaveStyle({ color: 'rgb(211, 47, 47)' })
  expect(hostile.getByTestId('unknown-unit-card')).toBeInTheDocument()
  expect(hostile.queryByText('Recursos')).not.toBeInTheDocument()

  const alliedLabel = allied.getByLabelText('Aliada · friend [Orion]')
  expect(within(alliedLabel).getByText('Superficie')).toHaveStyle({ color: 'rgb(46, 125, 50)' })
  // only the player's own deployments can be moved
  expect(allied.queryByRole('button', { name: /Mover unidades/ })).not.toBeInTheDocument()
})

it('lists fleets leaving a watched planet in their own section', async () => {
  renderOverview()
  await screen.findByRole('region', { name: /Flotas salientes \(1\)/ })
  const leaving = section(/Flotas salientes/)
  expect(leaving.getByLabelText('Hostil · scout')).toBeInTheDocument()
  expect(leaving.getByAltText('Station')).toBeInTheDocument()
  expect(leaving.getByAltText('Target')).toBeInTheDocument()
  // incoming fleets keep their own section
  expect(section(/Flotas entrantes/).queryByLabelText('Hostil · scout')).not.toBeInTheDocument()
})

it('reloads the player once, shortly after simultaneous arrivals of other players', async () => {
  const landed = [1, 2].map((index) => ({
    ...incoming[0],
    fleetId: `landed-fleet-${index}`,
    arriveAt: Date.now() - 1_000
  }))
  incoming.push(...landed)
  loadPlayer.mockClear()
  try {
    renderOverview()
    // the periodic refresh loads the player once when the overview is shown
    await waitFor(() => expect(loadPlayer).toHaveBeenCalledTimes(1))
    // both landings share one refresh, once the engine had time to settle the battle
    await waitFor(() => expect(loadPlayer).toHaveBeenCalledTimes(2), { timeout: 3_000 })
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(loadPlayer).toHaveBeenCalledTimes(2)
  } finally {
    incoming.splice(-landed.length)
  }
})

it('counts hidden units as ships or troops and shows defenses only when there are any', async () => {
  renderOverview()
  await screen.findByRole('region', { name: /Unidades de otros jugadores/ })
  // 5 visible ships, 3 defenses and 1 hidden unit
  const [hostile, allied] = section(/Unidades de otros jugadores/)
    .getAllByTestId('foreign-units')
    .map((card) => within(card))
  expect(hostile.getByText('5 + ?')).toBeInTheDocument()
  expect(hostile.getByText('?')).toBeInTheDocument()
  expect(within(hostile.getByTestId('FortIcon').parentElement!).getByText('3')).toBeInTheDocument()
  // no hidden units: plain amounts and no defenses counter
  expect(allied.getByText('9')).toBeInTheDocument()
  expect(allied.queryByText(/\?/)).not.toBeInTheDocument()
  expect(allied.queryByTestId('FortIcon')).not.toBeInTheDocument()
})

it('warns when the fleets could not be updated', async () => {
  vi.mocked(getIncomingFleets).mockRejectedValueOnce(new Error('network'))
  renderOverview()
  expect(
    await screen.findByText(
      'No se han podido actualizar las flotas: la información puede estar desactualizada.'
    )
  ).toBeInTheDocument()
})

it('shows who is conquering a planet in sight, even if it is not explored', async () => {
  renderOverview()
  await screen.findByRole('region', { name: 'Conquistas en curso (1)' })
  const conquest = section(/Conquistas en curso/)
  expect(conquest.getByText('1:1:1:3')).toBeInTheDocument()
  expect(conquest.getByText('Conquista de raider [Pirates]')).toBeInTheDocument()
  expect(conquest.getByText(/^(01:00:00|00:59:\d\d)$/)).toBeInTheDocument()
})

it('keeps the error when the probe arrives before its automatic exploration is turned off', async () => {
  const outbound = { ...flight, fleetType: 'EXPLORE_FLEET_TYPE', isAutomatic: true }
  fleets = [outbound]
  const { rerender } = render(
    <TranslationsProvider>
      <FleetsOverview isVisible />
    </TranslationsProvider>
  )
  let reject: (error: Error) => void = () => undefined
  stopExploration.mockReturnValue(new Promise((_, onReject) => (reject = onReject)))
  fireEvent.click(screen.getByRole('button', { name: /^Apagar la exploración automática/ }))

  // the return replaces the flight in the list
  fleets = [{ ...outbound, taskId: 'return-task', isReturning: true }]
  rerender(
    <TranslationsProvider>
      <FleetsOverview isVisible />
    </TranslationsProvider>
  )
  reject(new Error())
  expect(await screen.findByText(/^No se ha podido apagar/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Apagar la exploración automática/ })).toBeEnabled()
})

describe('the units on the planets of the player', () => {
  const second = { ...home, name: 'Second', coordinates: { ...home.coordinates, planet: 5 } }
  const third = { ...home, name: 'Third', coordinates: { ...home.coordinates, planet: 7 } }
  const cannon = { ...probe, type: 'DEFENSE', name: 'Cannon' }
  const planetCards = () => screen.getAllByTestId('own-planet').map((card) => within(card))

  beforeEach(() => {
    army = {
      planets: {
        principal: home,
        colonies: [
          { ...second, isPrincipal: false },
          { ...third, isPrincipal: false },
          { ...home, isPrincipal: true }
        ]
      },
      units: [
        {
          planet: second,
          units: [
            { unit: troop, amount: 12 },
            { unit: cannon, amount: 4 },
            { unit: fighter, amount: 0 }
          ]
        },
        { planet: third, units: [{ unit: probe, amount: 0 }] },
        ...surface
      ],
      fleets: []
    }
  })

  it('shows all the planets before the fleets, the principal one first', async () => {
    renderOverview(true, true)
    await screen.findByRole('region', { name: /^Flotas entrantes/ })
    expect(screen.getAllByRole('region')[0]).toHaveAccessibleName('Unidades en tus planetas (3)')

    const [first, last, empty] = planetCards()
    expect(first.getByText('Base')).toBeInTheDocument()
    expect(first.getByText('Planeta principal')).toBeInTheDocument()
    expect(last.getByText('Second')).toBeInTheDocument()
    expect(last.getByText('Colonia')).toBeInTheDocument()
    expect(last.getByText('12')).toBeInTheDocument()
    fireEvent.click(last.getByRole('button', { name: 'Ver las unidades en Second' }))
    expect(last.getByAltText('Trooper')).toBeInTheDocument()
    expect(last.getByAltText('Cannon')).toBeInTheDocument()
    expect(last.queryByAltText('Fighter')).not.toBeInTheDocument()

    expect(empty.getByText('Third')).toBeInTheDocument()
    expect(empty.getByText('Colonia')).toBeInTheDocument()
    expect(empty.getByText('No hay unidades desplegadas en este planeta')).toBeInTheDocument()
    expect(empty.queryByRole('button')).not.toBeInTheDocument()
  })

  it('sends a fleet from a planet with ships', () => {
    renderOverview(true, true)
    const [withShips, withoutShips] = planetCards()
    expect(withoutShips.getByRole('button', { name: 'Enviar flota desde 1:1:1:5' })).toBeDisabled()

    fireEvent.click(withShips.getByRole('button', { name: 'Enviar flota desde 1:1:1:1' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByRole('button', { name: 'Origen Base · 1:1:1:1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  it('does not show them in the other sections', () => {
    renderOverview()
    expect(screen.queryByTestId('own-planet')).toBeNull()
  })
})

const message = () => screen.queryByText(/^No hay flotas en vuelo/)
const nothing = { data: { fleets: [], foreignUnits: [], conquests: [] } } as unknown as Awaited<
  ReturnType<typeof getIncomingFleets>
>
const removeFleets = () => {
  fleets = []
  army = { units: [{ planet: home, units }], fleets: [] }
}

describe('the message of the section without fleets', () => {
  it('waits for the fleets of the other players', async () => {
    removeFleets()
    vi.mocked(getIncomingFleets).mockResolvedValueOnce(nothing)
    renderOverview(true, true)
    expect(message()).toBeNull()
    await waitFor(() => expect(message()).toBeInTheDocument())
  })

  it('does not appear with an incoming attack', async () => {
    removeFleets()
    renderOverview(true, true)
    expect(await screen.findByText(/^Flotas entrantes/)).toBeInTheDocument()
    expect(message()).toBeNull()
  })

  it('does not appear if the fleets could not be loaded', async () => {
    removeFleets()
    vi.mocked(getIncomingFleets).mockRejectedValueOnce(new Error())
    renderOverview(true, true)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(message()).toBeNull()
  })

  it('does not appear in the other sections', async () => {
    removeFleets()
    vi.mocked(getIncomingFleets).mockResolvedValueOnce(nothing)
    renderOverview()
    await act(async () => {})
    expect(message()).toBeNull()
  })
})

describe('the refreshes that overlap', () => {
  type Response = Awaited<ReturnType<typeof getIncomingFleets>>
  const attack = { data: { ...nothing.data, fleets: [incoming[0]] } } as unknown as Response
  const deployment = { data: { ...nothing.data, fleets: [incoming[1]] } } as unknown as Response

  const warning = () => screen.queryByText(/^No se han podido actualizar las flotas/)
  // the fleets of the other players that the section shows
  const owners = () => ['raider', 'friend'].filter((name) => screen.queryAllByText(name).length)
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  let responses: { resolve: (response: Response) => void; reject: (error: Error) => void }[]
  const answer = (refresh: number, response: Response) =>
    act(async () => responses[refresh].resolve(response))
  const fail = (refresh: number) => act(async () => responses[refresh].reject(new Error('network')))

  beforeEach(() => {
    vi.useFakeTimers()
    removeFleets()
    responses = []
    vi.mocked(getIncomingFleets).mockImplementation(
      () => new Promise((resolve, reject) => responses.push({ resolve, reject }))
    )
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.mocked(getIncomingFleets).mockImplementation(
      async () => ({ data: { fleets: incoming, foreignUnits, conquests } }) as unknown as Response
    )
  })

  async function renderTwoRefreshes() {
    renderOverview(true, true)
    await wait(15_000)
    expect(responses).toHaveLength(2)
  }

  it('keeps the warning when an old refresh ends well after a newer error', async () => {
    // the second refresh fails with the player, before it asks for the fleets
    loadPlayer
      .mockImplementationOnce(() => new Promise((resolve) => setTimeout(resolve, 8_000, undefined)))
      .mockRejectedValueOnce(new Error('network'))
    renderOverview(true, true)
    await wait(15_000)
    expect(responses).toHaveLength(1)
    expect(warning()).toBeInTheDocument()

    await answer(0, attack)
    expect(warning()).toBeInTheDocument()
    expect(message()).toBeNull()
  })

  it('keeps the data when an old refresh fails after a newer one that ended well', async () => {
    await renderTwoRefreshes()
    await answer(1, attack)
    await fail(0)
    expect(owners()).toEqual(['raider'])
    expect(warning()).toBeNull()
  })

  it('keeps the data of the newest refresh when they end in the opposite order', async () => {
    await renderTwoRefreshes()
    await answer(1, attack)
    await answer(0, deployment)
    expect(owners()).toEqual(['raider'])
  })

  it('does not hide an attack with an old refresh without fleets', async () => {
    await renderTwoRefreshes()
    await answer(1, attack)
    await answer(0, nothing)
    expect(owners()).toEqual(['raider'])
    expect(message()).toBeNull()
  })

  it('keeps the last data with the warning after an error, and recovers', async () => {
    renderOverview(true, true)
    await wait(0)
    await answer(0, attack)
    await wait(15_000)
    await fail(1)
    expect(owners()).toEqual(['raider'])
    expect(warning()).toBeInTheDocument()

    await wait(15_000)
    await answer(2, nothing)
    expect(owners()).toEqual([])
    expect(warning()).toBeNull()
    expect(message()).toBeInTheDocument()
  })

  it('shows an attack with a slow server, although a newer refresh is in progress', async () => {
    await renderTwoRefreshes()
    await answer(0, attack)
    expect(owners()).toEqual(['raider'])
  })
})
