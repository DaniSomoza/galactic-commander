import { act, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'

import { NavigationMenuProvider } from '../store/NavigationMenuContext'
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
vi.mock('../components/fleets-overview/FleetsOverview', () => ({
  default: ({ isVisible }: { isVisible: boolean }) => isVisible && <p>fleets</p>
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

it.each(sections)('shows the fleets only in the sections that use them: %s', (path) => {
  renderSection(path)
  const isVisible = ['/', '/ships', '/galaxies', '/planets'].includes(path)
  expect(screen.queryAllByText('fleets')).toHaveLength(isVisible ? 1 : 0)
})

it('goes to the top when the section changes', async () => {
  const router = renderSection('/ships')
  scrollTo.mockClear()
  await act(() => router.navigate('/researches'))
  expect(scrollTo).toHaveBeenCalledTimes(1)
  expect(scrollTo).toHaveBeenCalledWith(0, 0)
})
