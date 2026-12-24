import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

import { FleetType } from 'game-api-microservice/src/types/Fleets'

import ActiveFleet from '../components/active-fleet/ActiveFleet'
import { TranslationsProvider } from '../store/TranslationContext'

const recallFleet = vi.hoisted(() => vi.fn())
vi.mock('../store/FleetContext', () => ({ useFleet: () => ({ recallFleet }) }))
vi.mock('../utils/waitTaskToFinish', () => ({ default: () => new Promise(() => undefined) }))

const NOW = 1_700_000_000_000
const planet = (position: number) => ({
  name: 'Planet',
  isExplored: true,
  imgUrl: '/planet.png',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: position }
})

// left 20 minutes ago for a trip of one hour
function renderFleet(changes: object = {}) {
  const fleet = {
    taskId: 'finish',
    fleetType: 'ATTACK_FLEET_TYPE',
    isReturning: false,
    fromPlanet: planet(1),
    toPlanet: planet(2),
    units: [],
    resources: 0,
    startedAt: NOW - 1_200_000,
    arriveAt: NOW + 2_400_000,
    ...changes
  } as unknown as FleetType
  render(
    <TranslationsProvider>
      <ActiveFleet fleet={fleet} onFinishFleet={vi.fn()} />
    </TranslationsProvider>
  )
}
const recallButton = () =>
  screen.queryByRole('button', { name: 'Interrumpir la flota hacia 1:1:1:2' })
const confirmButton = () => screen.getByRole('button', { name: 'Interrumpir flota' })

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  recallFleet.mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
})

it('shows when the fleet would be back and recalls it after confirming', async () => {
  recallFleet.mockResolvedValue(undefined)
  renderFleet()
  fireEvent.click(recallButton()!)
  expect(
    screen.getByText('Dará la vuelta ahora y llegará a 1:1:1:1 en 00:20:00.')
  ).toBeInTheDocument()
  expect(recallFleet).not.toHaveBeenCalled()
  fireEvent.click(confirmButton())
  expect(recallFleet).toHaveBeenCalledWith('finish')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps the trip when the player goes back', async () => {
  renderFleet()
  fireEvent.click(recallButton()!)
  fireEvent.click(screen.getByRole('button', { name: 'Seguir el viaje' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(recallFleet).not.toHaveBeenCalled()
})

it('explains a rejected recall', async () => {
  recallFleet.mockRejectedValue(new Error())
  renderFleet()
  fireEvent.click(recallButton()!)
  fireEvent.click(confirmButton())
  expect(await screen.findByText(/No se ha podido interrumpir/)).toBeInTheDocument()
  expect(confirmButton()).toBeEnabled()
})

it.each([
  ['a return', { isReturning: true }],
  ['a local mission', { fromPlanet: planet(2) }],
  ['a fleet that has arrived', { arriveAt: NOW }]
])('does not offer to recall %s', (_, changes) => {
  renderFleet(changes)
  expect(recallButton()).not.toBeInTheDocument()
})
