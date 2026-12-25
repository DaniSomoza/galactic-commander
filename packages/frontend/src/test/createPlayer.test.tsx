import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

import Api from '../endpoints/Api'
import CreatePlayer from '../pages/game/CreatePlayer'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'session' })
}))
vi.mock('../hooks/useTaskTracking', () => ({ default: () => ({ isTaskProcessed: false }) }))
vi.mock('../endpoints/Api', () => ({
  default: {
    get: async () => ({
      data: {
        races: [
          { name: 'ELDERS_RACE_NAME', isAvailable: false },
          { name: 'Pirates', isAvailable: true },
          { name: 'HUMANS_RACE_NAME', isAvailable: true }
        ]
      }
    }),
    post: vi.fn(async () => ({ data: { task: { taskId: 'created' } } }))
  }
}))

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
