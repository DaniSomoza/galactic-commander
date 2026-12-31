import { act, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

import PlanetsBar from '../components/planets-bar/PlanetsBar'
import { TranslationsProvider } from '../store/TranslationContext'
import formatTimestamp from '../utils/formatTimestamp'

const mocks = vi.hoisted(() => ({
  getTask: vi.fn(),
  loadPlayer: vi.fn(),
  colonies: [] as object[],
  selected: 0
}))

vi.mock('../endpoints/game/taskEndpoints', () => ({ getTask: mocks.getTask }))
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    // like the API, the principal planet is also a colony, in another object
    selectedPlanet: structuredClone(mocks.colonies[mocks.selected]),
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
// a new snapshot of the player, always with new objects
const update = (rerender: (ui: ReactNode) => void, colonies: object[]) => {
  mocks.colonies = structuredClone(colonies)
  rerender(page())
}
const advance = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  mocks.loadPlayer.mockReset().mockResolvedValue(undefined)
  mocks.getTask.mockReset()
  mocks.selected = 0
})
afterEach(() => {
  // the state of a task is never asked
  expect(mocks.getTask).not.toHaveBeenCalled()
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

// The player is loaded 2 seconds after the end of a build
describe('the refresh of the planets that are not selected', () => {
  const home = planet(1, {})
  const DAY = 24 * 60 * 60

  it('loads the player once when a build ends', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    const { rerender } = render(page())

    await advance(11)
    expect(mocks.loadPlayer).not.toHaveBeenCalled()
    await advance(1)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)

    update(rerender, [home, planet(2, {})])
    await advance(60)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  })

  it('cancels the timer when the planet is selected', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    const { rerender } = render(page())

    await advance(11)
    mocks.selected = 1
    rerender(page())
    await advance(60)
    expect(mocks.loadPlayer).not.toHaveBeenCalled()
  })

  it('cancels the timer when it leaves the page', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    const { unmount } = render(page())

    await advance(11)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    ['cancelled', {}, 0],
    ['replaced', { troops: build(LARVA, 30, 'new') }, 1]
  ])('does not load the player for a build that was %s', async (_, unitBuild, loads) => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    const { rerender } = render(page())

    await advance(5)
    update(rerender, [home, planet(2, unitBuild)])
    await advance(26)
    expect(mocks.loadPlayer).not.toHaveBeenCalled()
    await advance(1)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(loads)
  })

  it('loads the player once for the builds that end in the same second', async () => {
    mocks.colonies = [
      home,
      planet(2, { troops: build(LARVA, 10, 'a'), defenses: build(MAW, 10, 'b') }),
      planet(3, { spaceships: build(STINGER, 10, 'c') })
    ]
    const { rerender } = render(page())

    await advance(12)
    // the engine still has to finish one of them
    update(rerender, [home, planet(2, {}), planet(3, { spaceships: build(STINGER, 10, 'c') })])
    await advance(60)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  })

  it('does not repeat the request while the engine is late', async () => {
    const colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    mocks.colonies = colonies
    const { rerender } = render(page())
    mocks.loadPlayer.mockImplementation(async () => update(rerender, colonies))

    await advance(12)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
    // the periodic refresh of the player also brings the same build
    for (let times = 0; times < 4; times++) {
      update(rerender, colonies)
      await advance(15)
    }
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  })

  it('does not try again after an error', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    mocks.loadPlayer.mockRejectedValue(new Error('network'))
    render(page())

    await advance(60)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
  })

  it('does not ask before the end of a build that is longer than the limit of a timer', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 30 * DAY) })]
    render(page())

    await advance(29 * DAY)
    expect(mocks.loadPlayer).not.toHaveBeenCalled()
  })

  it('leaves the builds of the selected planet to BuildUnitsProvider', async () => {
    mocks.colonies = [planet(1, { troops: build(LARVA, 10) }), planet(2, {})]
    render(page())

    await advance(60)
    expect(mocks.loadPlayer).not.toHaveBeenCalled()
  })

  it('follows the next build of the queue', async () => {
    mocks.colonies = [home, planet(2, { troops: build(LARVA, 10) })]
    const { rerender } = render(page())
    await advance(12)
    expect(screen.getByLabelText(/En construcción: Larva Fotox/)).toBeInTheDocument()

    update(rerender, [home, planet(2, { spaceships: build(STINGER, 40) })])
    expect(screen.queryByLabelText(/Larva Fotox/)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/En construcción: Aguijón/)).toBeInTheDocument()

    await advance(29)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(mocks.loadPlayer).toHaveBeenCalledTimes(2)
  })
})
