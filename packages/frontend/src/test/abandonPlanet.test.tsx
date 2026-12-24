import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

import GamePlanetSection from '../components/game-planet-section/GamePlanetSection'
import { TranslationsProvider } from '../store/TranslationContext'

const mocks = vi.hoisted(() => ({
  abandonPlanet: vi.fn(),
  waitTaskToFinish: vi.fn(),
  loadPlayer: vi.fn(),
  selectedPlanet: {} as object
}))

const coordinates = { galaxy: 1, sector: 1, system: 1, planet: 2 }
const colony = {
  name: 'Colony',
  imgUrl: '/colony.png',
  isPrincipal: false,
  resourceQuality: 50,
  coordinates,
  unitBuild: { troops: { activeBuild: {} }, spaceships: {}, defenses: {} }
}
const units = [
  { unit: { type: 'SPACESHIP' }, amount: 4 },
  { unit: { type: 'TROOP' }, amount: 10 },
  { unit: { type: 'TROOP' }, amount: 5 },
  { unit: { type: 'DEFENSE' }, amount: 3 }
]

vi.mock('../endpoints/game/planetEndpoints', () => ({ abandonPlanet: mocks.abandonPlanet }))
vi.mock('../utils/waitTaskToFinish', () => ({ default: mocks.waitTaskToFinish }))
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    selectedPlanet: mocks.selectedPlanet,
    loadPlayer: mocks.loadPlayer,
    player: { units: [{ planet: colony, units }] }
  })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: { '1:1:1:2': 1500 } })
}))

function renderPlanet(planet: object = colony) {
  mocks.selectedPlanet = planet
  render(
    <TranslationsProvider>
      <GamePlanetSection />
    </TranslationsProvider>
  )
}
const openButton = () => screen.queryByRole('button', { name: 'Abandonar el planeta 1:1:1:2' })
const confirmButton = () => screen.getByRole('button', { name: 'Abandonar planeta' })

beforeEach(() => {
  mocks.loadPlayer.mockReset()
  mocks.abandonPlanet.mockReset().mockResolvedValue({ data: { task: { taskId: 'order' } } })
  mocks.waitTaskToFinish.mockReset().mockResolvedValue({ status: 'PROCESSED' })
})

it('lists what is lost and abandons the colony after confirming', async () => {
  renderPlanet()
  fireEvent.click(openButton()!)
  expect(screen.getByText(/se quedan en el planeta: 1500/)).toBeInTheDocument()
  expect(screen.getByText('Defensas destruidas: 3')).toBeInTheDocument()
  expect(screen.getByText(/activas canceladas: 1/)).toBeInTheDocument()
  expect(screen.getByText(/pasan a órbita: 4/)).toBeInTheDocument()
  expect(screen.getByText(/en la superficie: 15/)).toBeInTheDocument()
  expect(mocks.abandonPlanet).not.toHaveBeenCalled()

  fireEvent.click(confirmButton())
  await waitFor(() => expect(mocks.loadPlayer).toHaveBeenCalled())
  expect(mocks.abandonPlanet).toHaveBeenCalledWith(coordinates)
  expect(mocks.waitTaskToFinish).toHaveBeenCalledWith('order')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps the planet when the player goes back', async () => {
  renderPlanet()
  fireEvent.click(openButton()!)
  fireEvent.click(screen.getByRole('button', { name: 'Conservar planeta' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(mocks.abandonPlanet).not.toHaveBeenCalled()
})

it('explains a rejected order', async () => {
  mocks.waitTaskToFinish.mockResolvedValue({ status: 'ERROR' })
  renderPlanet()
  fireEvent.click(openButton()!)
  fireEvent.click(confirmButton())
  expect(await screen.findByText(/No se ha podido abandonar/)).toBeInTheDocument()
  expect(confirmButton()).toBeEnabled()
})

it('does not offer to abandon the principal planet', () => {
  renderPlanet({ ...colony, isPrincipal: true })
  expect(openButton()).not.toBeInTheDocument()
})
