import { act, fireEvent, render, screen } from '@testing-library/react'
import PlanetsBar from '../components/planets-bar/PlanetsBar'
import { PlayerResourcesProvider } from '../store/PlayerResourcesContext'
import { TranslationsProvider } from '../store/TranslationContext'
import { vi } from 'vitest'
import { PlayerProvider, usePlayer } from '../store/PlayerContext'
import { ResearchProvider, useResearch } from '../store/ResearchContext'
import { BuildUnitsProvider, useBuildUnits } from '../store/buildUnitsContext'

const getPlayer = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/playerEndpoints', () => ({ getPlayer }))
vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'token' })
}))

function QueueView() {
  const { loadPlayer } = usePlayer()
  const { activeResearch, researchQueue } = useResearch()
  const { activeBuildSpaceships, buildSpaceshipsQueue } = useBuildUnits()
  return (
    <div>
      <button onClick={() => loadPlayer()}>Load</button>
      <span>
        {activeResearch?.research.name} / {researchQueue.join(',')}
      </span>
      <span>
        {activeBuildSpaceships?.amount} / {buildSpaceshipsQueue[0]?.amount}
      </span>
    </div>
  )
}

it('refreshes a pending queue after reload and stops once active work and waiting lists arrive', async () => {
  vi.useFakeTimers()
  const executeTaskAt = Date.now() + 60000
  const snapshot = (pendingQueueWork: boolean) => ({
    data: {
      pendingQueueWork,
      player: {
        race: { units: [] },
        researches: {
          queue: ['Hull'],
          activeResearch: pendingQueueWork
            ? undefined
            : { research: { name: 'Attack' }, executeTaskAt }
        },
        planets: {
          principal: {
            unitBuild: {
              troops: { queue: [] },
              defenses: { queue: [] },
              spaceships: {
                queue: [{ unitName: 'Probe', amount: 3 }],
                activeBuild: pendingQueueWork
                  ? undefined
                  : { unitName: 'Probe', amount: 2, executeTaskAt }
              }
            }
          }
        }
      }
    }
  })
  getPlayer.mockResolvedValueOnce(snapshot(true)).mockResolvedValue(snapshot(false))
  const view = render(
    <PlayerProvider>
      <ResearchProvider>
        <BuildUnitsProvider>
          <QueueView />
        </BuildUnitsProvider>
      </ResearchProvider>
    </PlayerProvider>
  )
  try {
    await act(async () => {
      screen.getByText('Load').click()
    })
    expect(getPlayer).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(screen.getByText('Attack / Hull')).toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(getPlayer).toHaveBeenCalledTimes(2)
  } finally {
    view.unmount()
    vi.useRealTimers()
  }
})

it('switches local balances and queues, retains global research and follows fresh colony data', async () => {
  const executeTaskAt = Date.now() + 60000
  function planet(index: number, name: string, resources: number, amount: number) {
    return {
      coordinates: { galaxy: 1, sector: 1, system: 1, planet: index },
      name,
      isExplored: true,
      isPrincipal: name === 'Home',
      imgUrl: '/planet.jpg',
      resources,
      resourceQuality: 0,
      lastResourceProductionTime: 0,
      units: [],
      unitBuild: {
        troops: { queue: [] },
        defenses: { queue: [] },
        spaceships: { queue: [{ amount: amount + 1 }], activeBuild: { amount, executeTaskAt } }
      }
    }
  }
  const home = planet(1, 'Home', 400, 1)
  const colony = planet(2, 'Colony', 0, 3)
  const snapshot = (colonies: (typeof home)[]) => ({
    data: {
      pendingQueueWork: false,
      player: {
        planets: { principal: home, colonies },
        perks: [],
        race: { units: [] },
        researches: {
          activeResearch: { research: { name: 'Attack' }, executeTaskAt },
          queue: ['Hull']
        },
        units: [{ planet: planet(3, 'Outpost', 50, 1) }]
      }
    }
  })
  getPlayer
    .mockResolvedValueOnce(snapshot([colony, home]))
    .mockResolvedValueOnce(snapshot([home, planet(2, 'Colony', 350, 5)]))
    .mockResolvedValueOnce(snapshot([home]))
  render(
    <TranslationsProvider>
      <PlayerProvider>
        <PlayerResourcesProvider>
          <ResearchProvider>
            <BuildUnitsProvider>
              <PlanetsBar />
              <QueueView />
            </BuildUnitsProvider>
          </ResearchProvider>
        </PlayerResourcesProvider>
      </PlayerProvider>
    </TranslationsProvider>
  )
  const refresh = () => fireEvent.click(screen.getByText('Load'))
  refresh()
  expect(await screen.findByText('400')).toBeInTheDocument()
  const planets = screen.getAllByRole('button', { name: /Seleccionar el planeta/ })
  expect(planets.map((planet) => planet.getAttribute('aria-label'))).toEqual([
    'Seleccionar el planeta Home (1:1:1:1)',
    'Seleccionar el planeta Colony (1:1:1:2)'
  ])
  const isPressed = () => planets.map((planet) => planet.getAttribute('aria-pressed'))
  expect(isPressed()).toEqual(['true', 'false'])
  fireEvent.click(planets[1])
  expect(isPressed()).toEqual(['false', 'true'])
  expect(await screen.findByText('3 / 4')).toBeInTheDocument()
  expect(screen.getByText('0')).toBeInTheDocument()
  expect(screen.getByText('Attack / Hull')).toBeInTheDocument()
  refresh()
  expect(await screen.findByText('5 / 6')).toBeInTheDocument()
  expect(await screen.findByText('350')).toBeInTheDocument()
  refresh()
  expect(await screen.findByText('1 / 2')).toBeInTheDocument()
  expect(screen.getByText('Home')).toBeInTheDocument()
})
