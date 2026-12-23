import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

import Api from '../endpoints/Api'
import CreatePlayer from '../pages/game/CreatePlayer'

vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'session' })
}))
vi.mock('../hooks/useTaskTracking', () => ({ default: () => ({ isTaskProcessed: false }) }))
vi.mock('../endpoints/Api', () => ({
  default: {
    get: async () => ({ data: { races: [{ name: 'Pirates' }] } }),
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
