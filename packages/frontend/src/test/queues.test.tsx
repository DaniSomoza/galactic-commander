import { act, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { PlayerProvider, usePlayer } from '../store/PlayerContext'
import { ResearchProvider, useResearch } from '../store/ResearchContext'
import { BuildUnitsProvider, useBuildUnits } from '../store/buildUnitsContext'

const getPlayer = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/playerEndpoints', () => ({ getPlayer }))
vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'token' })
}))
vi.mock('../store/GameInfoContext', () => ({
  useGameInfo: () => ({ selectedUniverse: { name: 'universe' } })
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
