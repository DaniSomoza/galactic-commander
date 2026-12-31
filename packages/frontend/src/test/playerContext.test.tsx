import { act, fireEvent, render, screen } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { useEffect } from 'react'
import { vi } from 'vitest'

import FleetsOverview from '../components/fleets-overview/FleetsOverview'
import PlanetsBar from '../components/planets-bar/PlanetsBar'
import { FleetProvider, useFleet } from '../store/FleetContext'
import { PlayerProvider, usePlayer } from '../store/PlayerContext'
import { PlayerResourcesProvider } from '../store/PlayerResourcesContext'
import { ResearchProvider, useResearch } from '../store/ResearchContext'
import { TranslationsProvider } from '../store/TranslationContext'

const getPlayer = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/playerEndpoints', () => ({ getPlayer }))
vi.mock('../endpoints/game/fleetsEndpoints', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getIncomingFleets: async () => ({ data: { fleets: [], foreignUnits: [], conquests: [] } })
}))
let sessionToken = 'token'
vi.mock('../store/AuthorizationContext', () => ({ useAuthorization: () => ({ sessionToken }) }))

const planet = (index: number, name: string, resources = 0) => ({
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: index },
  name,
  isExplored: true,
  isPrincipal: name === 'Home',
  imgUrl: '/planet.jpg',
  resources,
  resourceQuality: 0,
  lastResourceProductionTime: 0,
  units: [],
  unitBuild: { troops: { queue: [] }, defenses: { queue: [] }, spaceships: { queue: [] } }
})
const home = planet(1, 'Home')
const probe = { type: 'SPACESHIP', name: 'Probe', imgUrl: '/probe.png', stats: { speed: 5000 } }

const answerWith = (changes: object = {}) => ({
  data: {
    pendingQueueWork: false,
    player: {
      planets: { principal: home, colonies: [home] },
      perks: [],
      race: { units: [] },
      researches: { researched: [], queue: [] },
      units: [],
      fleets: [],
      ...changes
    }
  }
})

const flight = {
  taskId: 'flight-task',
  fleetType: 'EXPLORE_FLEET_TYPE',
  isReturning: false,
  isStationed: false,
  fromPlanet: home,
  toPlanet: planet(3, 'Target'),
  units: [{ amount: 1, unit: probe }],
  resources: 0,
  startedAt: Date.now(),
  arriveAt: Date.now() + 3_600_000
}

// Before and after an order that uses resources and units, and starts a research
const before = answerWith({
  planets: { principal: planet(1, 'Home', 900), colonies: [planet(1, 'Home', 900)] },
  units: [{ planet: home, units: [{ unit: probe, amount: 5 }] }]
})
const after = answerWith({
  planets: { principal: planet(1, 'Home', 400), colonies: [planet(1, 'Home', 400)] },
  units: [{ planet: home, units: [{ unit: probe, amount: 4 }] }],
  researches: {
    researched: [],
    queue: ['Hull'],
    activeResearch: { research: { name: 'Attack' }, executeTaskAt: Date.now() + 3_600_000 }
  }
})

let requests: { resolve: (answer: object) => void; reject: (error: Error) => void }[]
let loadErrors: Error[]

function PlayerView() {
  const { player, isPlayerLoading, createPlayerTaskId, loadPlayer } = usePlayer()
  const { unitsInThePlanet } = useFleet()
  const { activeResearch, researchQueue } = useResearch()
  return (
    <>
      <button onClick={() => loadPlayer().catch((error) => loadErrors.push(error))}>Load</button>
      <p data-testid="player">{isPlayerLoading ? 'loading' : player ? 'player' : 'no player'}</p>
      <p data-testid="units">{unitsInThePlanet.map(({ amount }) => amount)}</p>
      <p data-testid="researches">{[activeResearch?.research.name, ...researchQueue].join()}</p>
      <p data-testid="creation">{createPlayerTaskId}</p>
    </>
  )
}

const page = (children = <></>) => (
  <TranslationsProvider>
    <PlayerProvider>
      <PlayerResourcesProvider>
        <ResearchProvider>
          <FleetProvider>
            <PlayerView />
            {children}
          </FleetProvider>
        </ResearchProvider>
      </PlayerResourcesProvider>
    </PlayerProvider>
  </TranslationsProvider>
)

const load = () => fireEvent.click(screen.getByText('Load'))
const answer = (request: number, data: object) => act(async () => requests[request].resolve(data))
const fail = (request: number, error: Error) => act(async () => requests[request].reject(error))
const text = (id: string) => screen.getByTestId(id).textContent

const playerNotFound = (taskId: string) =>
  new AxiosError('failed', undefined, undefined, undefined, {
    status: 404,
    data: { error: 'player not found', details: { taskId } }
  } as AxiosResponse)

beforeEach(() => {
  vi.useFakeTimers()
  sessionToken = 'token'
  requests = []
  loadErrors = []
  getPlayer.mockReset()
  getPlayer.mockImplementation(
    () => new Promise((resolve, reject) => requests.push({ resolve, reject }))
  )
})
afterEach(() => {
  vi.useRealTimers()
})

it('does not restore resources, units and researches with an old answer', async () => {
  render(page(<PlanetsBar />))
  load()
  load()
  await answer(1, after)
  await answer(0, before)

  expect(screen.getByText('400')).toBeInTheDocument()
  expect(text('units')).toBe('4')
  expect(text('researches')).toBe('Attack,Hull')
  expect(getPlayer).toHaveBeenCalledTimes(2)
})

it('keeps a new fleet when an answer from before it arrives late', async () => {
  // the overview starts the first request
  render(page(<FleetsOverview isVisible showEmptyMessage />))
  load()
  await answer(1, answerWith({ fleets: [flight] }))
  expect(screen.getByText('Flotas en vuelo (1)')).toBeInTheDocument()

  await answer(0, answerWith())
  expect(screen.getByText('Flotas en vuelo (1)')).toBeInTheDocument()
  expect(screen.queryByText(/^No hay flotas en vuelo/)).toBeNull()
})

it('keeps the selected planet when an answer from before its conquest arrives late', async () => {
  render(page(<PlanetsBar />))
  load()
  load()
  const colony = planet(2, 'Colony')
  await answer(1, answerWith({ planets: { principal: home, colonies: [home, colony] } }))
  const select = () => screen.getByRole('button', { name: /Seleccionar el planeta Colony/ })
  fireEvent.click(select())

  await answer(0, answerWith())
  expect(select()).toHaveAttribute('aria-pressed', 'true')
})

it('does not ask again for a queue that an old answer says that is pending', async () => {
  render(page())
  load()
  load()
  await answer(1, after)
  await answer(0, { data: { ...before.data, pendingQueueWork: true } })
  await act(() => vi.advanceTimersByTimeAsync(5_000))
  expect(getPlayer).toHaveBeenCalledTimes(2)
})

it('applies an answer although a newer request is pending, and then the newer one', async () => {
  render(page())
  load()
  load()
  await answer(0, before)
  expect(text('units')).toBe('5')
  await answer(1, after)
  expect(text('units')).toBe('4')
})

it('does not restore the player after a logout', async () => {
  const { rerender } = render(page())
  load()
  await answer(0, before)
  load()
  sessionToken = ''
  rerender(page())
  expect(text('player')).toBe('no player')

  await answer(1, before)
  expect(text('player')).toBe('no player')
})

it('ignores the requests of the previous session, but not the first one of the new session', async () => {
  // like the pages of the game: a child loads the player when the session changes
  function Loader() {
    const { loadPlayer } = usePlayer()
    useEffect(() => {
      void loadPlayer()
    }, [loadPlayer])
    return null
  }
  const { rerender } = render(page(<Loader />))
  sessionToken = 'other token'
  rerender(page(<Loader />))
  expect(requests).toHaveLength(2)

  await answer(0, before)
  expect(text('player')).toBe('loading')
  await answer(1, after)
  expect(text('units')).toBe('4')
})

it('keeps the player after an error, tells it to the caller and recovers', async () => {
  render(page())
  load()
  await answer(0, before)
  load()
  const error = new Error('network')
  await fail(1, error)
  expect(loadErrors).toEqual([error])
  expect(text('units')).toBe('5')

  load()
  await answer(2, after)
  expect(text('units')).toBe('4')
})

it('keeps the newest order to create the player', async () => {
  render(page())
  load()
  load()
  await fail(1, playerNotFound('second-order'))
  await fail(0, playerNotFound('first-order'))
  expect(text('creation')).toBe('second-order')
  // the callers know the result of their own request
  expect(loadErrors).toHaveLength(2)
})
