import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { PlanetTab } from 'game-api-microservice/src/types/Planet'
import { vi } from 'vitest'

import GamePlanetsPage from '../pages/game/GamePlanetsPage'
import { TranslationsProvider } from '../store/TranslationContext'

const mocks = vi.hoisted(() => ({
  getExploredPlanets: vi.fn(),
  abandonPlanet: vi.fn(),
  waitTaskToFinish: vi.fn(),
  loadPlayer: vi.fn(),
  colonies: [] as object[]
}))

const at = (planet: number) => ({ galaxy: 1, sector: 1, system: 1, planet })
const base = { imgUrl: '/planet.jpg', isExplored: true, resourceQuality: 60, units: [] }
const owner = { username: 'me' }
const home = { ...base, name: 'Home', isPrincipal: true, coordinates: at(1), owner }
const colony = {
  ...base,
  name: 'Colony',
  isPrincipal: false,
  coordinates: at(2),
  owner,
  unitBuild: { troops: {}, spaceships: {}, defenses: {} },
  units: [{ name: 'TROOP_LISAN_AL_GAIB_HERO_NAME', type: 'TROOP', isHero: true }]
}
const heroUnits = [{ unit: colony.units[0], amount: 1 }]

vi.mock('../endpoints/game/planetEndpoints', () => ({
  getExploredPlanets: mocks.getExploredPlanets,
  abandonPlanet: mocks.abandonPlanet
}))
vi.mock('../utils/waitTaskToFinish', () => ({ default: mocks.waitTaskToFinish }))
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    selectedPlanet: home,
    loadPlayer: mocks.loadPlayer,
    player: {
      user: { username: 'me' },
      planets: { principal: home, colonies: mocks.colonies },
      units: [{ planet: home, units: heroUnits }],
      fleets: []
    }
  })
}))
vi.mock('../store/FleetContext', () => ({ useFleet: () => ({ fleets: [] }) }))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: {} })
}))
vi.mock('../hooks/useExplorePlanet', () => ({
  default: () => ({ probesInThePlanet: [], hasFleetSlotsAvailable: true })
}))

const page = () => (
  <TranslationsProvider>
    <GamePlanetsPage />
  </TranslationsProvider>
)
const answer = (planets: object[], total = planets.length, pages = 1) => ({
  data: { planets, total, pages }
})

beforeEach(() => {
  mocks.colonies = [home, colony]
  mocks.getExploredPlanets.mockReset().mockResolvedValue(answer([]))
  mocks.abandonPlanet.mockReset().mockResolvedValue({ data: { task: { taskId: 'order' } } })
  mocks.waitTaskToFinish.mockReset().mockResolvedValue({ status: 'PROCESSED' })
  mocks.loadPlayer.mockReset().mockResolvedValue(undefined)
})

it('starts with the own planets and only offers to abandon the colonies', async () => {
  // the list does not have the units of the planet, so the dialog must use the colony
  mocks.getExploredPlanets.mockResolvedValue(answer([home, { ...colony, units: [] }]))
  const { rerender } = render(page())
  expect(await screen.findByText('Planetas explorados: 2')).toBeInTheDocument()
  expect(mocks.getExploredPlanets).toHaveBeenCalledWith('OWN', 1)
  expect(screen.getAllByRole('button', { name: /^Abandonar el planeta/ })).toHaveLength(1)
  expect(screen.getAllByRole('button', { name: /^Enviar flota al planeta/ })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: /^Explorar planeta/ })).toHaveLength(2)

  fireEvent.click(screen.getByRole('button', { name: 'Abandonar el planeta 1:1:1:2' }))
  expect(screen.getByText(/Héroes que pierdes.*Lisan al Gaib/)).toBeInTheDocument()

  mocks.getExploredPlanets.mockResolvedValue(answer([home]))
  mocks.loadPlayer.mockImplementation(async () => {
    mocks.colonies = [home]
    rerender(page())
  })
  fireEvent.click(screen.getByRole('button', { name: 'Abandonar planeta' }))
  expect(await screen.findByText('Planetas explorados: 1')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps the explanation when the planet was already lost and leaves the list', async () => {
  mocks.getExploredPlanets.mockResolvedValue(answer([home, colony]))
  const { rerender } = render(page())
  fireEvent.click(await screen.findByRole('button', { name: 'Abandonar el planeta 1:1:1:2' }))
  mocks.getExploredPlanets.mockResolvedValue(answer([home]))
  mocks.waitTaskToFinish.mockResolvedValue({ status: 'ERROR' })
  mocks.loadPlayer.mockImplementation(async () => {
    mocks.colonies = [home]
    rerender(page())
  })
  fireEvent.click(screen.getByRole('button', { name: 'Abandonar planeta' }))
  await waitFor(() => expect(screen.queryByText('Colony')).not.toBeInTheDocument())
  expect(screen.getByText(/No se ha podido abandonar/)).toBeInTheDocument()
})

it('shows each tab with the owner of its planets', async () => {
  const enemy = {
    ...base,
    name: 'Lair',
    coordinates: at(5),
    owner: { username: 'raider', allianceName: 'Wolves' }
  }
  mocks.getExploredPlanets.mockImplementation(async (tab: PlanetTab) =>
    answer(tab === 'ENEMY' ? [enemy] : [])
  )
  render(page())
  expect(await screen.findByText('No tienes planetas')).toBeInTheDocument()
  const tabs = within(screen.getByRole('tablist')).getAllByRole('tab')
  expect(tabs.map(({ textContent }) => textContent)).toEqual([
    'Propios',
    'Aliados',
    'Enemigos',
    'Neutrales',
    'Especiales'
  ])
  fireEvent.click(tabs[2])
  expect(await screen.findByText('Dueño: raider [Wolves]')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Abandonar/ })).not.toBeInTheDocument()
  fireEvent.click(tabs[4])
  expect(screen.queryByText('Lair')).not.toBeInTheDocument()
  expect(await screen.findByText(/ningún planeta especial/)).toBeInTheDocument()
})

it('ignores the late answer of another tab', async () => {
  let late: (value: unknown) => void = () => undefined
  mocks.getExploredPlanets
    .mockReturnValueOnce(new Promise((resolve) => (late = resolve)))
    .mockResolvedValue(answer([{ ...base, name: 'Rock', coordinates: at(7) }]))
  render(page())
  fireEvent.click(screen.getByRole('tab', { name: 'Neutrales' }))
  expect(await screen.findByText('Rock')).toBeInTheDocument()
  late(answer([home]))
  await waitFor(() => expect(screen.queryByText('Home')).not.toBeInTheDocument())
  expect(screen.getByText('Rock')).toBeInTheDocument()
})

it('changes of page, and goes back when the page no longer exists', async () => {
  mocks.getExploredPlanets.mockImplementation(async (_tab: PlanetTab, page: number) =>
    page === 3 ? answer([], 24, 2) : answer([{ ...home, name: 'Page ' + page }], 25, 3)
  )
  render(page())
  expect(await screen.findByText('Page 1')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 3' }))
  expect(await screen.findByText('Page 2')).toBeInTheDocument()
  expect(mocks.getExploredPlanets.mock.calls.map(([, page]) => page)).toEqual([1, 3, 2])
  fireEvent.click(screen.getByRole('tab', { name: 'Enemigos' }))
  await waitFor(() => expect(mocks.getExploredPlanets).toHaveBeenLastCalledWith('ENEMY', 1))
})

it('keeps the planets when the current page is pressed again', async () => {
  mocks.getExploredPlanets.mockImplementation(async (_tab: PlanetTab, page: number) =>
    answer([{ ...home, name: 'Page ' + page }], 25, 3)
  )
  render(page())
  expect(await screen.findByText('Page 1')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'page 1' }))
  expect(screen.getByText('Page 1')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Go to page 2' })).toBeInTheDocument()
  expect(mocks.getExploredPlanets).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
  expect(await screen.findByText('Page 2')).toBeInTheDocument()
})

describe('who can abandon a planet', () => {
  const abandonButton = () => screen.queryByRole('button', { name: /^Abandonar el planeta/ })

  async function openTab(name: string, planet: object) {
    mocks.getExploredPlanets.mockResolvedValue(answer([planet]))
    render(page())
    fireEvent.click(screen.getByRole('tab', { name }))
    expect(await screen.findByText('Colony')).toBeInTheDocument()
  }

  it('offers it for an own special planet', async () => {
    await openTab('Especiales', { ...colony, isSpecial: true })
    expect(abandonButton()).toBeInTheDocument()
  })

  // the colony was lost, but the data of the player still has it
  it.each([
    ['Enemigos', { username: 'raider' }],
    ['Especiales', { username: 'raider' }],
    ['Aliados', { username: 'friend' }],
    ['Neutrales', undefined]
  ])('does not offer it in %s for a colony that was already lost', async (tab, owner) => {
    await openTab(tab, { ...colony, owner })
    expect(abandonButton()).not.toBeInTheDocument()
  })

  it('waits until the data of the player has the new colony', async () => {
    mocks.colonies = [home]
    await openTab('Especiales', colony)
    expect(abandonButton()).not.toBeInTheDocument()
  })
})

it('explains an error', async () => {
  mocks.getExploredPlanets.mockRejectedValue(new Error('offline'))
  render(page())
  expect(await screen.findByText('No se han podido cargar los planetas')).toBeInTheDocument()
})
