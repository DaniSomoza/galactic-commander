import { act, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'

import PlanetsBar from '../components/planets-bar/PlanetsBar'
import { RETRY_INTERVAL } from '../constants'
import { TranslationsProvider } from '../store/TranslationContext'
import formatTimestamp from '../utils/formatTimestamp'

const mocks = vi.hoisted(() => ({
  waitTaskToFinish: vi.fn(),
  loadPlayer: vi.fn(),
  colonies: [] as object[]
}))

vi.mock('../utils/waitTaskToFinish', () => ({ default: mocks.waitTaskToFinish }))
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    // like the API, the principal planet is also a colony, in another object
    selectedPlanet: structuredClone(mocks.colonies[0]),
    loadPlayer: mocks.loadPlayer,
    player: { planets: { colonies: mocks.colonies }, units: [], fleets: [] }
  })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: {} })
}))

const NOW = 1_800_000_000_000
const LARVA = 'TROOP_FOTOX_LARVA_NAME'
const STINGER = 'SPACESHIP_FOTOX_STINGER_NAME'
const MAW = 'DEFENSE_FOTOX_EARTH_MAW_NAME'

const build = (unitName: string, seconds: number, taskId = unitName) => ({
  activeBuild: { unitName, amount: 5, executeTaskAt: NOW + seconds * 1000, taskId }
})
const planet = (index: number, unitBuild: object) => ({
  name: `Planet ${index}`,
  isExplored: true,
  isPrincipal: index === 1,
  imgUrl: '/planet.png',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: index },
  units: [],
  unitBuild: { troops: {}, spaceships: {}, defenses: {}, ...unitBuild }
})
const page = () => (
  <TranslationsProvider>
    <PlanetsBar />
  </TranslationsProvider>
)
const advance = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  mocks.loadPlayer.mockReset().mockResolvedValue(undefined)
  mocks.waitTaskToFinish.mockReset().mockResolvedValue({ status: 'PROCESSED' })
})
afterEach(() => {
  vi.useRealTimers()
})

it('shows the image of what each planet is building, only the active builds', () => {
  mocks.colonies = [
    planet(1, {
      defenses: build(MAW, 60),
      troops: build(LARVA, 60),
      spaceships: build(STINGER, 60)
    }),
    planet(2, { spaceships: build(STINGER, 90, 'other') }),
    planet(3, { troops: { queue: [{ unitName: LARVA, amount: 1 }] } })
  ]
  render(page())

  const builds = screen.getAllByRole('button', { name: /Seleccionar el planeta/ }).map((card) =>
    within(card)
      .queryAllByLabelText(/En construcción/)
      .map((item) => item.querySelector('img')?.getAttribute('src'))
  )
  const stinger = '/units/fotox/spaceships/fotox_stinger_unit.jpeg'
  expect(builds).toEqual([
    [
      '/units/fotox/troops/fotox_larva_unit.jpeg',
      stinger,
      '/units/fotox/defenses/fotox_earth_maw_unit.jpeg'
    ],
    [stinger],
    []
  ])
  const end = formatTimestamp(NOW + 90_000)
  expect(screen.getByLabelText(`En construcción: Aguijón × 5. Termina: ${end}`)).toBeInTheDocument()
})

it('loads the player when a build of a planet that is not selected finishes', async () => {
  mocks.colonies = [
    planet(1, { troops: build(LARVA, 5, 'selected') }),
    planet(2, { troops: build(LARVA, 30, 'last'), defenses: build(MAW, 10, 'first') })
  ]
  const { rerender } = render(page())

  // the one of the selected planet is of BuildUnitsProvider
  await advance(9)
  expect(mocks.waitTaskToFinish).not.toHaveBeenCalled()
  await advance(1)
  expect(mocks.waitTaskToFinish.mock.calls).toEqual([['first']])
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)

  mocks.colonies = [planet(1, {}), planet(2, { troops: build(LARVA, 30, 'last') })]
  rerender(page())
  await advance(19)
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(mocks.waitTaskToFinish).toHaveBeenLastCalledWith('last')
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(2)
})

it('tries again after a temporary error, and stops when it leaves the page', async () => {
  mocks.colonies = [planet(1, {}), planet(2, { troops: build(LARVA, 1) })]
  mocks.loadPlayer.mockRejectedValue(new Error('network'))
  const { unmount } = render(page())

  await advance(1)
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  await advance(RETRY_INTERVAL / 1000)
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(2)
  unmount()
  await advance(RETRY_INTERVAL / 1000)
  expect(mocks.loadPlayer).toHaveBeenCalledTimes(2)
})
