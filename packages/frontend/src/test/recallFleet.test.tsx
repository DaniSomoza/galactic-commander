import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

import { FleetType } from 'game-api-microservice/src/types/Fleets'

import ActiveFleet from '../components/active-fleet/ActiveFleet'
import { TranslationsProvider } from '../store/TranslationContext'

const { recallFleet, stopExploration } = vi.hoisted(() => ({
  recallFleet: vi.fn(),
  stopExploration: vi.fn()
}))
vi.mock('../store/FleetContext', () => ({
  useFleet: () => ({ recallFleet, stopExploration })
}))
vi.mock('../utils/waitTaskToFinish', () => ({ default: () => new Promise(() => undefined) }))

const NOW = 1_700_000_000_000
const planet = (position: number) => ({
  name: 'Planet',
  isExplored: true,
  imgUrl: '/planet.png',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: position }
})

// left 20 minutes ago for a trip of one hour
function renderFleet(changes: object = {}, onError = vi.fn()) {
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
      <ActiveFleet fleet={fleet} onFinishFleet={vi.fn()} onError={onError} />
    </TranslationsProvider>
  )
}
const recallButton = () =>
  screen.queryByRole('button', { name: 'Interrumpir la flota hacia 1:1:1:2' })
const confirmButton = () => screen.getByRole('button', { name: 'Interrumpir flota' })

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  recallFleet.mockReset()
  stopExploration.mockReset()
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

describe('automatic exploration', () => {
  const automatic = { fleetType: 'EXPLORE_FLEET_TYPE', isAutomatic: true }
  const stopButton = () =>
    screen.queryByRole('button', { name: /^Apagar la exploración automática/ })

  it.each([false, true])(
    'can be turned off during the trip (returning: %s)',
    async (isReturning) => {
      stopExploration.mockResolvedValue(undefined)
      renderFleet({ ...automatic, isReturning })
      expect(screen.getByTitle('Exploración automática')).toBeInTheDocument()
      fireEvent.click(stopButton()!)
      expect(stopExploration).toHaveBeenCalledWith('finish')
      await waitFor(() => expect(stopButton()).toBeEnabled())
    }
  )

  it('reports a rejected order', async () => {
    const onError = vi.fn()
    stopExploration.mockRejectedValue(new Error())
    renderFleet(automatic, onError)
    fireEvent.click(stopButton()!)
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.stringMatching(/^No se ha podido apagar/))
    )
  })

  it('says that a recall turns it off too', () => {
    renderFleet(automatic)
    fireEvent.click(recallButton()!)
    expect(screen.getByText('También se apaga la exploración automática.')).toBeInTheDocument()
  })

  it.each([
    ['a normal exploration', { ...automatic, isAutomatic: false }],
    ['a probe that has arrived', { ...automatic, arriveAt: NOW }]
  ])('does not offer it for %s', (_, changes) => {
    renderFleet(changes)
    expect(stopButton()).not.toBeInTheDocument()
  })
})
