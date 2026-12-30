import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { TaskLogEntryType } from 'game-api-microservice/src/types/TaskLog'
import { gameErrors } from 'game-engine/src/domain/errors/GameEngineError'
import { vi } from 'vitest'

import GameTasksPage from '../pages/game/GameTasksPage'
import { TranslationsProvider } from '../store/TranslationContext'
import translateTaskError from '../utils/translateTaskError'

const getTasks = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/taskEndpoints', () => ({ getTasks }))

const getMessage = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/messagesEndpoints', () => ({ getMessage }))
vi.mock('../components/exploration-report/ExplorationReport', () => ({
  default: ({ report }: { report: { fleetId: string } }) => <p>exploration {report.fleetId}</p>
}))
vi.mock('../components/battle/InboxBattleReport', () => ({
  default: ({ reportId }: { reportId: string }) => <p>report {reportId}</p>
}))

const planet = (planet: number) => ({
  name: `Planet ${planet}`,
  imgUrl: '/planet.jpg',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet }
})
const base = {
  createdAt: 1000,
  executeTaskAt: null,
  processedAt: 5000,
  errorDetails: null,
  result: {}
}
const flight = {
  ...base,
  taskId: 'flight',
  type: 'FINISH_FLEET_UNITS_TASK',
  status: 'PROCESSED',
  details: {
    fromPlanet: planet(1),
    toPlanet: planet(2),
    fleetType: 'TRANSPORT_FLEET_TYPE',
    resources: 1234,
    units: [{ unit: { name: 'SPACESHIP_PIRATE_CRUISER_NAME', type: 'SPACESHIP' }, amount: 7 }]
  }
} as TaskLogEntryType
const research = {
  ...base,
  taskId: 'research',
  type: 'START_RESEARCH_TASK',
  status: 'ERROR',
  errorDetails: gameErrors.NO_RESOURCES_AVAILABLE,
  details: { researches: [{ name: 'PIRATE_FLEET_ATTACK_RESEARCH_NAME' }] }
} as TaskLogEntryType

const answer = (tasks: TaskLogEntryType[], pages = 1) => ({
  data: { tasks, total: tasks.length, pages }
})
function open() {
  render(
    <TranslationsProvider>
      <GameTasksPage />
    </TranslationsProvider>
  )
}

beforeEach(() => {
  getTasks.mockReset().mockResolvedValue(answer([flight, research], 3))
})

it('lists the executed tasks and shows the units, planets and cargo of a flight', async () => {
  open()
  expect(await screen.findByTitle('Completada')).toBeInTheDocument()
  expect(getTasks).toHaveBeenLastCalledWith({ status: 'FINISHED', page: 1 })
  expect(screen.getByTitle('Fallida')).toBeInTheDocument()

  fireEvent.click(screen.getByText('Llegada de flota'))
  expect(screen.getByAltText('Planet 1')).toBeInTheDocument()
  expect(screen.getByAltText('Planet 2')).toBeInTheDocument()
  expect(screen.getByText('Misión').nextSibling).toHaveTextContent('Transportar recursos')
  expect(screen.getByText('Recursos a bordo').nextSibling).toHaveTextContent(/1.?234/)
  // in the row and in the card of the unit
  expect(screen.getAllByText('7')).toHaveLength(2)
})

it('shows a lost battle as a completed task, with its report, losses and id', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  const { units } = flight.details
  const lost = {
    ...flight,
    result: { battle: 'LOST', fate: 'DESTROYED', reportId: 'r1', loot: 0, losses: units }
  } as TaskLogEntryType
  getTasks.mockResolvedValue(answer([lost]))
  open()
  expect(await screen.findByTitle('Completada')).toBeInTheDocument()
  expect(screen.getByText('Destruida')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Derrota'))
  expect(screen.getByRole('region', { name: 'Unidades perdidas' })).toHaveTextContent('7')

  fireEvent.click(screen.getByRole('button', { name: 'Copiar identificador' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('flight'))

  fireEvent.click(screen.getByRole('button', { name: 'Informe de batalla' }))
  expect(within(screen.getByRole('dialog')).getByText('report r1')).toBeInTheDocument()
})

it('only downloads an exploration report when the player opens it', async () => {
  const explored = { ...flight, result: { explorationMessageId: 'old' } }
  getTasks.mockResolvedValue(answer([explored]))
  const message = { type: 'EXPLORATION_REPORT_MESSAGE', data: { fleetId: 'f1' } }
  getMessage.mockResolvedValueOnce({ data: { message } }).mockRejectedValueOnce(new Error())
  open()
  fireEvent.click(await screen.findByText('Llegada de flota'))
  expect(getMessage).not.toHaveBeenCalled()

  const button = screen.getByRole('button', { name: 'Informe de exploración' })
  fireEvent.click(button)
  expect(await screen.findByText('exploration f1')).toBeInTheDocument()
  expect(getMessage).toHaveBeenCalledWith('old', expect.any(AbortSignal))

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // deleted in another tab
  fireEvent.click(button)
  expect(
    await screen.findByText('No se pudo cargar el informe de exploración.')
  ).toBeInTheDocument()
})

it('shows an exploration without report', async () => {
  getTasks.mockResolvedValue(answer([{ ...flight, result: { outcome: 'EXPLORED' } }]))
  open()
  expect(await screen.findByTitle('Completada')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Llegada de flota'))
  expect(screen.getAllByText('Explorado').length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: /Informe/ })).not.toBeInTheDocument()
})

it('has no link to a report that the player has deleted', async () => {
  // the server does not send the id of a deleted message
  const gone = { ...flight, result: { battle: 'WON' as const } }
  getTasks.mockResolvedValue(answer([gone]))
  open()
  fireEvent.click(await screen.findByText('Llegada de flota'))
  expect(screen.getByText('Recursos a bordo')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Informe/ })).not.toBeInTheDocument()
})

it('separates the return of a flight from its arrival', async () => {
  const back = { ...flight, details: { ...flight.details, isReturning: true } }
  getTasks.mockResolvedValue(answer([back]))
  open()
  expect(await screen.findByText('Regreso de flota')).toBeInTheDocument()
  expect(screen.getByText('Transportar recursos')).toBeInTheDocument()
  expect(screen.queryByText('Llegada de flota')).not.toBeInTheDocument()
})

it('explains why a task failed', async () => {
  open()
  fireEvent.click(await screen.findByText('Inicio de investigación'))
  expect(screen.getByRole('alert')).toHaveTextContent('Motivo: no había recursos suficientes')
})

it('filters by status and date, and goes back to the first page', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: 'Go to page 2' }))
  await waitFor(() => expect(getTasks).toHaveBeenLastCalledWith({ status: 'FINISHED', page: 2 }))

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Estado' }))
  fireEvent.click(screen.getByRole('option', { name: 'Pendientes' }))
  await waitFor(() => expect(getTasks).toHaveBeenLastCalledWith({ status: 'PENDING', page: 1 }))

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Tipo' }))
  fireEvent.click(screen.getByRole('option', { name: 'Flotas' }))
  await waitFor(() =>
    expect(getTasks).toHaveBeenLastCalledWith({ status: 'PENDING', category: 'FLEET', page: 1 })
  )

  // whole days in the time zone of the player
  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-02' } })
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-02' } })
  await waitFor(() =>
    expect(getTasks).toHaveBeenLastCalledWith({
      status: 'PENDING',
      category: 'FLEET',
      page: 1,
      from: new Date(2026, 11, 2).getTime(),
      to: new Date(2026, 11, 3).getTime() - 1
    })
  )

  const calls = getTasks.mock.calls.length
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } })
  expect(screen.getByText('Debe ser posterior a la fecha inicial')).toBeInTheDocument()
  expect(getTasks).toHaveBeenCalledTimes(calls)
})

it('shows an error and an empty log', async () => {
  getTasks.mockRejectedValueOnce(new Error('network'))
  open()
  expect(await screen.findByText('No se han podido cargar las tareas')).toBeInTheDocument()
  getTasks.mockResolvedValue(answer([]))
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
  expect(await screen.findByText('No hay tareas')).toBeInTheDocument()
  expect(screen.queryByText('No se han podido cargar las tareas')).not.toBeInTheDocument()
})

it('translates every rejection that a player can cause', () => {
  const translate = (key: string) => key
  const internal = Object.entries(gameErrors)
    .filter(([, text]) => translateTaskError(text, translate) === 'TASK_ERROR_INTERNAL')
    .map(([code]) => code)
  expect(internal.sort()).toEqual([
    'INVALID_BUILD_DURATION',
    'INVALID_CONQUEST',
    'INVALID_FLEET',
    'INVALID_FLEET_UNIT',
    'INVALID_RACE',
    'INVALID_RESEARCH',
    'INVALID_RESEARCH_DURATION',
    'INVALID_TASK',
    'INVALID_UNIT',
    'NO_HOME_PLANET',
    'PLAYER_ALREADY_CREATED',
    'UNKNOWN_TASK',
    'UNSUPPORTED_TASK_VERSION'
  ])
})

it('shows the survivors without a ship apart from the units lost', async () => {
  const { units } = flight.details
  const landed = [{ unit: { name: 'TROOP_PIRATE_CADET_NAME', type: 'TROOP' }, amount: 80 }]
  const result = { battle: 'LOST', fate: 'LANDED', losses: units, landed }
  getTasks.mockResolvedValue(answer([{ ...flight, result } as TaskLogEntryType]))
  open()
  expect(await screen.findByText('En la superficie')).toBeInTheDocument()
  expect(screen.queryByText('Destruida')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('Llegada de flota'))
  expect(screen.getByRole('region', { name: 'Unidades perdidas' })).toHaveTextContent('7')
  expect(screen.getByRole('region', { name: /Supervivientes/ })).toHaveTextContent('80')
})

it('shows what was requested when something else left', async () => {
  const unit = flight.details.units![0].unit
  const requested = { units: [{ unit, amount: 100 }], resources: 11_500 }
  const departure = {
    ...flight,
    type: 'START_FLEET_UNITS_TASK',
    details: { ...flight.details, requested }
  } as TaskLogEntryType
  getTasks.mockResolvedValue(answer([departure]))
  open()
  fireEvent.click(await screen.findByText('Salida de flota'))
  expect(screen.getByText('Recursos a bordo').nextSibling).toHaveTextContent(/1.?234/)
  expect(screen.getByText('Recursos solicitados').nextSibling).toHaveTextContent(/11.?500/)
  expect(screen.getByText('Unidades solicitadas').nextSibling).toHaveTextContent(/^100 × /)
})

describe('when the number of pages changes', () => {
  // the answer of the API for a number of pages, also for a page that does not exist
  const serve = (pages: number) =>
    getTasks.mockImplementation(async ({ page }: { page: number }) => ({
      ...answer(page <= pages ? [{ ...flight, taskId: `page ${page}` }] : [], pages)
    }))
  const pagesAsked = () => getTasks.mock.calls.map(([query]) => query.page)
  const refresh = () => fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
  const isCurrent = (page: number) =>
    waitFor(() =>
      expect(screen.getByRole('button', { name: `page ${page}` })).toHaveAttribute(
        'aria-current',
        'page'
      )
    )

  async function openPage(page: number, pages: number) {
    serve(pages)
    open()
    fireEvent.click(await screen.findByRole('button', { name: `Go to page ${page}` }))
    await isCurrent(page)
    getTasks.mockClear()
  }
  // wait for a possible loop of requests
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))

  it('goes to the last page that exists and keeps the filters', async () => {
    await openPage(5, 5)
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-02' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Go to page 5' }))
    await isCurrent(5)
    getTasks.mockClear()
    serve(3)
    refresh()
    await isCurrent(3)
    await settle()
    expect(pagesAsked()).toEqual([5, 3])
    const from = new Date(2026, 11, 2).getTime()
    expect(getTasks).toHaveBeenLastCalledWith({ status: 'FINISHED', from, page: 3 })
  })

  it('shows the only page left', async () => {
    await openPage(2, 2)
    serve(1)
    refresh()
    await waitFor(() => expect(screen.queryByRole('navigation')).not.toBeInTheDocument())
    await settle()
    expect(pagesAsked()).toEqual([2, 1])
    expect(screen.getByText('Llegada de flota')).toBeInTheDocument()
    expect(screen.queryByText('No hay tareas')).not.toBeInTheDocument()
  })

  it('goes back to the first page of an empty list', async () => {
    await openPage(2, 2)
    serve(0)
    refresh()
    expect(await screen.findByText('No hay tareas')).toBeInTheDocument()
    await settle()
    expect(pagesAsked()).toEqual([2, 1])
  })

  it('stays in a page that still exists', async () => {
    await openPage(2, 3)
    serve(2)
    refresh()
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /page 3/ })).not.toBeInTheDocument()
    )
    await settle()
    expect(pagesAsked()).toEqual([2])
    await isCurrent(2)
  })

  it('shows the error of the second request', async () => {
    await openPage(2, 2)
    getTasks.mockResolvedValueOnce(answer([], 1)).mockRejectedValueOnce(new Error('network'))
    refresh()
    expect(await screen.findByText('No se han podido cargar las tareas')).toBeInTheDocument()
    await settle()
    expect(pagesAsked()).toEqual([2, 1])
  })

  it('ignores an old answer after changing the filters', async () => {
    await openPage(2, 2)
    let answerOld: (data: unknown) => void = () => undefined
    getTasks.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)))
    refresh()
    serve(1)
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Estado' }))
    fireEvent.click(screen.getByRole('option', { name: 'Pendientes' }))
    await waitFor(() => expect(screen.queryByRole('navigation')).not.toBeInTheDocument())
    answerOld(answer([], 0))
    await settle()
    expect(pagesAsked()).toEqual([2, 1])
    expect(getTasks).toHaveBeenLastCalledWith({ status: 'PENDING', page: 1 })
    expect(screen.getByText('Llegada de flota')).toBeInTheDocument()
  })
})
