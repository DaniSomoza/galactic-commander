import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

import GamePlanetSection from '../components/game-planet-section/GamePlanetSection'
import { TranslationsProvider } from '../store/TranslationContext'

const mocks = vi.hoisted(() => ({
  abandonPlanet: vi.fn(),
  waitTaskToFinish: vi.fn(),
  loadPlayer: vi.fn(),
  selectedPlanet: {} as object,
  colonies: [] as object[],
  fleets: [] as object[]
}))

const coordinates = { galaxy: 1, sector: 1, system: 1, planet: 2 }
const colony = {
  name: 'Colony',
  imgUrl: '/colony.png',
  isPrincipal: false,
  resourceQuality: 50,
  coordinates,
  units: [],
  unitBuild: { troops: { activeBuild: {} }, spaceships: {}, defenses: {} }
}
const principal = {
  ...colony,
  isPrincipal: true,
  coordinates: { ...coordinates, planet: 1 }
}
const units: { unit: { type: string; name?: string }; amount: number }[] = [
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
    player: {
      planets: { colonies: mocks.colonies },
      units: [{ planet: colony, units }],
      fleets: mocks.fleets
    }
  })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: { '1:1:1:2': 1500 } })
}))

const page = () => (
  <TranslationsProvider>
    <GamePlanetSection />
  </TranslationsProvider>
)
function renderPlanet(planet: object = colony) {
  mocks.selectedPlanet = planet
  mocks.colonies = [principal, colony]
  return render(page())
}
const openButton = () => screen.queryByRole('button', { name: 'Abandonar el planeta 1:1:1:2' })
const confirmButton = () => screen.getByRole('button', { name: 'Abandonar planeta' })

beforeEach(() => {
  mocks.fleets = []
  mocks.loadPlayer.mockReset().mockResolvedValue(undefined)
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

const hero = { name: 'TROOP_LISAN_AL_GAIB_HERO_NAME', type: 'TROOP', isHero: true }
const arrakis = {
  ...colony,
  name: 'PLANET_ARRAKIS_NAME',
  description: 'PLANET_ARRAKIS_DESCRIPTION',
  isSpecial: true,
  units: [{ name: 'TROOP_FREMEN_NAME', type: 'TROOP', isHero: false }, hero]
}

it('shows the name and the star of a special planet', () => {
  renderPlanet(arrakis)
  expect(screen.getByText('Arrakis')).toBeInTheDocument()
  expect(screen.getByTitle('Planeta especial')).toBeInTheDocument()
  expect(screen.getByLabelText(/dunas sin fin/)).toBeInTheDocument()
})

it('does not show the star on the other planets', () => {
  renderPlanet()
  expect(screen.getByText('Colony')).toBeInTheDocument()
  expect(screen.queryByTitle('Planeta especial')).not.toBeInTheDocument()
})

it('warns about the hero that is lost, even in a flight', () => {
  const { unmount } = renderPlanet(arrakis)
  fireEvent.click(openButton()!)
  expect(screen.queryByText(/Héroes que pierdes/)).not.toBeInTheDocument()
  unmount()

  mocks.fleets = [{ units: [{ unit: hero, amount: 1 }] }]
  renderPlanet(arrakis)
  fireEvent.click(openButton()!)
  expect(screen.getByText(/Héroes que pierdes.*: Lisan al Gaib/)).toBeInTheDocument()
})

it('does not count the lost hero among the troops that stay', () => {
  units.push({ unit: hero, amount: 1 })
  renderPlanet(arrakis)
  fireEvent.click(openButton()!)
  units.pop()
  expect(screen.getByText(/Héroes que pierdes/)).toBeInTheDocument()
  expect(screen.getByText(/en la superficie: 15/)).toBeInTheDocument()
})

it('keeps the planet when the player goes back', async () => {
  renderPlanet()
  fireEvent.click(openButton()!)
  fireEvent.click(screen.getByRole('button', { name: 'Conservar planeta' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(mocks.abandonPlanet).not.toHaveBeenCalled()
})

const rejections: [string, () => void][] = [
  ['rejected by the engine', () => mocks.waitTaskToFinish.mockResolvedValue({ status: 'ERROR' })],
  ['rejected by the API', () => mocks.abandonPlanet.mockRejectedValue(new Error('409'))]
]

describe.each(rejections)('an order %s', (_name, reject) => {
  beforeEach(() => {
    reject()
  })

  it('refreshes the player and explains that the planet is lost', async () => {
    const { rerender } = renderPlanet()
    // the refreshed player no longer has the colony, so the principal planet is selected
    mocks.loadPlayer.mockImplementation(async () => {
      mocks.selectedPlanet = principal
      mocks.colonies = [principal]
      rerender(page())
    })
    fireEvent.click(openButton()!)
    fireEvent.click(confirmButton())

    expect(await screen.findByText(/No se ha podido abandonar/)).toBeInTheDocument()
    await waitFor(() => expect(mocks.loadPlayer).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('button', { name: 'Abandonar planeta' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Defensas destruidas/)).not.toBeInTheDocument()

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(openButton()).not.toBeInTheDocument()
  })

  it('can be repeated if the planet is still a colony, even if the refresh fails', async () => {
    mocks.loadPlayer.mockRejectedValue(new Error('offline'))
    renderPlanet()
    fireEvent.click(openButton()!)
    fireEvent.click(confirmButton())
    expect(await screen.findByText(/No se ha podido abandonar/)).toBeInTheDocument()
    await waitFor(() => expect(confirmButton()).toBeEnabled())
  })
})

it('does not offer to abandon the principal planet', () => {
  renderPlanet(principal)
  expect(openButton()).not.toBeInTheDocument()
})
