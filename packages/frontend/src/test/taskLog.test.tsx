import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { TaskLogEntryType } from 'game-api-microservice/src/types/TaskLog'
import { gameErrors } from 'game-engine/src/domain/errors/GameEngineError'
import { vi } from 'vitest'

import GameTasksPage from '../pages/game/GameTasksPage'
import { TranslationsProvider } from '../store/TranslationContext'
import translateTaskError from '../utils/translateTaskError'

const getTasks = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/taskEndpoints', () => ({ getTasks }))

const planet = (planet: number) => ({
  name: `Planet ${planet}`,
  imgUrl: '/planet.jpg',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet }
})
const base = { createdAt: 1000, executeTaskAt: null, processedAt: 5000, errorDetails: null }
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
  const list = await screen.findByRole('list', { name: 'Logs' })
  expect(getTasks).toHaveBeenLastCalledWith({ status: 'FINISHED', page: 1 })
  expect(within(list).getByTitle('Completada')).toBeInTheDocument()
  expect(within(list).getByTitle('Fallida')).toBeInTheDocument()

  fireEvent.click(within(list).getByText('Llegada de flota'))
  expect(screen.getByAltText('Planet 1')).toBeInTheDocument()
  expect(screen.getByAltText('Planet 2')).toBeInTheDocument()
  expect(screen.getByText('Transportar recursos')).toBeInTheDocument()
  expect(screen.getByText('Recursos a bordo').nextSibling).toHaveTextContent(/1.?234/)
  expect(screen.getByText('7')).toBeInTheDocument()
})

it('shows the planet of the mission in the return of a flight', async () => {
  const back = { ...flight, details: { ...flight.details, isReturning: true } }
  getTasks.mockResolvedValue(answer([back]))
  open()
  expect(await screen.findByText('Regreso de flota')).toBeInTheDocument()
  expect(screen.getByText(/Transportar recursos · 1:1:1:1/)).toBeInTheDocument()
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

  // whole days in the time zone of the player
  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-02' } })
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-02' } })
  await waitFor(() =>
    expect(getTasks).toHaveBeenLastCalledWith({
      status: 'PENDING',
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
