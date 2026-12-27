import { fireEvent, render, screen, within } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'

import Api from '../endpoints/Api'
import CreatePlayer from '../pages/game/CreatePlayer'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'session' })
}))
vi.mock('../hooks/useTaskTracking', () => ({ default: () => ({ isTaskProcessed: false }) }))
vi.mock('../endpoints/Api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const races = [
  { name: 'ELDERS_RACE_NAME', isAvailable: false },
  { name: 'Pirates', isAvailable: true },
  { name: 'HUMANS_RACE_NAME', isAvailable: true }
]
const failure = (status: number, error: string) =>
  new AxiosError(error, undefined, undefined, undefined, {
    status,
    data: { error }
  } as AxiosResponse)

beforeEach(() => {
  vi.mocked(Api.get).mockImplementation(async (url) => {
    if (url.endsWith('/player')) {
      throw failure(404, 'player not found')
    }
    return { data: { races } } as AxiosResponse
  })
  vi.mocked(Api.post).mockResolvedValue({
    data: { task: { taskId: 'created' } }
  } as AxiosResponse)
})

it('starts with race selection and submits only the race for the signed-in user', async () => {
  render(
    <MemoryRouter>
      <CreatePlayer />
    </MemoryRouter>
  )
  expect(await screen.findByRole('combobox')).toHaveTextContent('Pirates')
  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Finish'))
  await screen.findByText('Creating new player...')
  expect(Api.post).toHaveBeenCalledWith(expect.stringMatching(/\/player$/), { raceName: 'Pirates' })
})

it('shows the races that are not available, but they cannot be chosen', async () => {
  render(
    <TranslationsProvider>
      <MemoryRouter>
        <CreatePlayer />
      </MemoryRouter>
    </TranslationsProvider>
  )
  fireEvent.mouseDown(await screen.findByRole('combobox'))
  const options = within(screen.getByRole('listbox'))
  expect(options.getByRole('option', { name: 'ancianos' })).toHaveAttribute('aria-disabled', 'true')
  expect(options.getByRole('option', { name: 'humanos' })).not.toHaveAttribute('aria-disabled')
  // the first available race is selected
  expect(options.getByRole('option', { name: 'Pirates' })).toHaveAttribute('aria-selected', 'true')
})

it('waits for the player when it was already ordered, and allows another try after an error', async () => {
  render(
    <TranslationsProvider>
      <MemoryRouter>
        <CreatePlayer />
      </MemoryRouter>
    </TranslationsProvider>
  )
  vi.mocked(Api.post).mockRejectedValueOnce(failure(500, 'Internal Server error'))
  await screen.findByRole('combobox')
  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Finish'))
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido crear el jugador')

  vi.mocked(Api.post).mockRejectedValueOnce(failure(409, 'player already created'))
  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Finish'))
  expect(await screen.findByText('Creating new player...')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('enters the game when a player ordered before a reload appears', async () => {
  render(
    <MemoryRouter initialEntries={['/create-player']}>
      <Routes>
        <Route path="/create-player" element={<CreatePlayer />} />
        <Route path="/" element={<p>dashboard</p>} />
      </Routes>
    </MemoryRouter>
  )
  await screen.findByRole('combobox')
  const player = { planets: { colonies: [], principal: {} }, race: { units: [] } }
  vi.mocked(Api.get).mockResolvedValue({ data: { races, player } } as AxiosResponse)
  expect(await screen.findByText('dashboard', undefined, { timeout: 4_000 })).toBeInTheDocument()
})
