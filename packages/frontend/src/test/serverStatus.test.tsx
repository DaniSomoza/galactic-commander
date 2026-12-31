import { act, fireEvent, render, screen } from '@testing-library/react'
import type {
  ServerPeriodType,
  ServerStatusType
} from 'game-api-microservice/src/types/ServerStatus'
import { vi } from 'vitest'

import ServerStatusPage from '../pages/game/ServerStatusPage'
import { TranslationsProvider } from '../store/TranslationContext'

const getServerStatus = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/gameEndpoints', () => ({ getServerStatus }))

const empty: ServerPeriodType = {
  processed: 0,
  rejected: 0,
  failedCycles: 0,
  seconds: 0,
  slowSeconds: 0,
  meanMs: 0,
  p95Ms: 0,
  p99Ms: 0,
  failedTasks: 0,
  slowest: []
}
const status: ServerStatusType = {
  checkedAt: 0,
  health: 'OK',
  lastProcessedTime: 0,
  lagMs: 0,
  pendingTasks: 0,
  overdueTasks: 0,
  failingTasks: [],
  blockedSecond: null,
  blocked: { fleets: 0, researches: 0, builds: 0 },
  lastDayFrom: 0,
  lastDay: empty,
  total: empty
}
const second = {
  second: 0,
  startedAt: 0,
  endedAt: 1_500,
  durationMs: 1_500,
  lagStartMs: 0,
  lagEndMs: 1_500,
  tasks: 7,
  tasksByType: {},
  rejected: 0,
  retries: 0,
  failures: 0,
  battles: 1,
  battlePlayers: 3,
  battleUnits: 900
}
const answer = (changes: Partial<ServerStatusType> = {}) => ({
  data: { status: { ...status, ...changes } }
})

async function open() {
  render(
    <TranslationsProvider>
      <ServerStatusPage />
    </TranslationsProvider>
  )
  await act(async () => {})
}

beforeEach(() => {
  vi.useFakeTimers()
  getServerStatus.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})

it('shows a server that works, without data yet', async () => {
  getServerStatus.mockResolvedValue(answer())
  await open()
  expect(screen.getByText('Funciona')).toBeInTheDocument()
  expect(screen.getByText('Todavía no hay segundos con tareas')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('shows the lag and the work that did not finish', async () => {
  getServerStatus.mockResolvedValue(
    answer({
      health: 'WARNING',
      lagMs: 12_000,
      blocked: { fleets: 2, researches: 1, builds: 0 }
    })
  )
  await open()
  expect(screen.getByText('Con retraso')).toBeInTheDocument()
  expect(screen.getByText('00:00:12')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent(
    '2 flotas, 1 investigaciones y 0 construcciones'
  )
})

it('separates a very late server from a blocked one', async () => {
  getServerStatus.mockResolvedValue(answer({ health: 'CRITICAL', lagMs: 90_000 }))
  await open()
  expect(screen.getByText('Parado o muy retrasado')).toBeInTheDocument()
})

it('shows the task that blocks the game', async () => {
  getServerStatus.mockResolvedValue(
    answer({
      health: 'CRITICAL',
      failingTasks: [
        {
          taskId: 'task-1',
          type: 'FINISH_CONQUEST_TASK',
          error: 'TypeError',
          attempts: 40,
          firstFailedAt: 0,
          lastFailedAt: 0
        }
      ],
      blockedSecond: { ...second, failures: 41, tasksByType: { FINISH_FLEET_UNITS_TASK: 12 } }
    })
  )
  await open()
  expect(screen.getByText('Bloqueado')).toBeInTheDocument()
  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent('Fin de conquista ha fallado 40 veces')
  expect(alert).toHaveTextContent('Excepción TypeError, tarea task-1')
  // the tasks that were completed before it
  expect(screen.getByText('12 × Llegada de flota')).toBeInTheDocument()
  expect(screen.getByText('41')).toBeInTheDocument()
})

it('separates the last day from the whole game', async () => {
  const record = { value: 1_500, second: 0 }
  getServerStatus.mockResolvedValue(
    answer({
      total: {
        ...empty,
        seconds: 1,
        longest: record,
        maxLag: record,
        mostTasks: record,
        slowest: [{ ...second, durationMs: 1_500, tasksByType: { FINISH_FLEET_UNITS_TASK: 7 } }]
      }
    })
  )
  await open()
  expect(screen.queryByText('7 × Llegada de flota')).toBeNull()
  expect(screen.getByText(/horas completas desde el/)).toBeInTheDocument()
  fireEvent.click(screen.getByText('Toda la partida'))
  expect(screen.getByText(/máximos son de toda la partida/)).toBeInTheDocument()
  expect(screen.getByText('7 × Llegada de flota')).toBeInTheDocument()
  expect(screen.getByText('900')).toBeInTheDocument()
  expect(screen.queryByText('Transacciones repetidas')).toBeNull()
})

it('shows the version that processed each second, if it is known', async () => {
  const slowest = [
    { ...second, version: 'v0.0.2' },
    { ...second, second: 1_000 }
  ]
  getServerStatus.mockResolvedValue(answer({ lastDay: { ...empty, slowest } }))
  await open()
  expect(screen.getAllByText('Versión del juego')).toHaveLength(1)
  expect(screen.getByText('v0.0.2')).toBeInTheDocument()
})

it('does not keep an old status when the server stops answering, and recovers', async () => {
  getServerStatus.mockResolvedValueOnce(answer()).mockRejectedValueOnce(new Error('no server'))
  await open()
  expect(screen.getByText('Funciona')).toBeInTheDocument()
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(screen.queryByText('Funciona')).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent('no responde')
  getServerStatus.mockResolvedValue(answer())
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(screen.getByText('Funciona')).toBeInTheDocument()
})
