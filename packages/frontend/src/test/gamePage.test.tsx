import { act, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'

import NavigationMenuProvider from '../store/NavigationMenuProvider'
import GamePage from '../pages/game/GamePage'
import * as routes from '../routes/routes'

const { provider, nothing } = vi.hoisted(() => ({
  provider: ({ children }: { children: ReactNode }) => children,
  nothing: { default: () => null }
}))

vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'token' })
}))
vi.mock('../hooks/usePlayerStatus', () => ({ default: () => ({ status: 'READY' }) }))
vi.mock('../store/GameInfoContext', () => ({ GameInfoProvider: provider }))
vi.mock('../store/PlayerContext', () => ({ PlayerProvider: provider }))
vi.mock('../store/PlayerResourcesContext', () => ({ PlayerResourcesProvider: provider }))
vi.mock('../store/ResearchContext', () => ({ ResearchProvider: provider }))
vi.mock('../store/MessagesContext', () => ({ MessagesProvider: provider }))
vi.mock('../store/FleetContext', () => ({ FleetProvider: provider }))
vi.mock('../store/buildUnitsContext', () => ({
  BuildUnitsProvider: provider,
  useBuildUnits: () => ({})
}))
vi.mock('../components/game-navigation-bar/GameNavigationBar', () => nothing)
vi.mock('../components/fleets-label/FleetsLabel', () => nothing)
vi.mock('../components/planets-label/PlanetsLabel', () => nothing)
vi.mock('../components/population-label/PopulationLabel', () => nothing)
vi.mock('../components/energy-label/EnergyLabel', () => nothing)
vi.mock('../components/defenses-label/DefensesLabel', () => nothing)
vi.mock('../components/active-research/ActiveResearch', () => nothing)
vi.mock('../components/active-units-build/ActiveUnitsBuild', () => nothing)
vi.mock('../components/planets-bar/PlanetsBar', () => nothing)
vi.mock('../components/messages-button/MessagesButton', () => nothing)
vi.mock('../components/fleets-overview/FleetsOverview', () => ({
  default: ({ isVisible, showEmptyMessage }: Record<string, boolean>) => (
    <>
      {isVisible && <p>fleets</p>}
      {showEmptyMessage && <p>empty message</p>}
    </>
  )
}))

const sections = Object.entries(routes)
  .filter(([name]) => name.startsWith('GAME_') && name !== 'GAME_CREATE_PLAYER_PATH')
  .map(([, path]) => (path.startsWith('/') ? path : `/${path}`))

function renderSection(path: string) {
  const router = createMemoryRouter(
    [{ path: '/', element: <GamePage />, children: sections.map((path) => ({ path })) }],
    { initialEntries: [path] }
  )
  render(
    <NavigationMenuProvider>
      <RouterProvider router={router} />
    </NavigationMenuProvider>
  )
  return router
}

const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

const withFleets = ['/', '/galaxies', '/planets', '/fleets']
const withoutFleets = sections.filter((path) => !withFleets.includes(path))
const withFinalSlash = (paths: string[]) =>
  paths.filter((path) => path !== '/').flatMap((path) => [path, `${path}/`])

it.each(['/', ...withFinalSlash(withFleets)])('shows the fleets in %s', (path) => {
  renderSection(path)
  expect(screen.getByText('fleets')).toBeInTheDocument()
})

it.each(withFinalSlash(withoutFleets))('hides the fleets in %s', (path) => {
  renderSection(path)
  expect(screen.queryByText('fleets')).not.toBeInTheDocument()
})

it('shows and hides the fleets when the section changes', async () => {
  const router = renderSection('/researches')
  for (const [path, isVisible] of [
    ['/fleets/', true],
    ['/ships', false],
    ['/', true],
    ['/defenses/', false],
    ['/planets', true]
  ] as const) {
    await act(() => router.navigate(path))
    expect(screen.queryAllByText('fleets')).toHaveLength(isVisible ? 1 : 0)
  }
})

it.each(sections)('says that there are no fleets only in its section: %s', (path) => {
  renderSection(path)
  expect(screen.queryAllByText('empty message')).toHaveLength(path === '/fleets' ? 1 : 0)
})

it('goes to the top when the section changes', async () => {
  const router = renderSection('/ships')
  scrollTo.mockClear()
  await act(() => router.navigate('/researches'))
  expect(scrollTo).toHaveBeenCalledTimes(1)
  expect(scrollTo).toHaveBeenCalledWith(0, 0)
})
