import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { vi } from 'vitest'
import { TranslationsProvider } from '../store/TranslationContext'
import { getGalaxy } from '../endpoints/game/galaxyEndpoints'
import GameGalaxiesPage from '../pages/game/GameGalaxiesPage'

const home = {
  name: 'Base',
  isExplored: true,
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 }
}
const away = { ...home, name: 'Station', coordinates: { ...home.coordinates, sector: 2 } }
const target = { ...home, name: 'Target', coordinates: { ...home.coordinates, planet: 3 } }
const units = [
  {
    amount: 1,
    unit: {
      type: 'SPACESHIP',
      name: 'Probe',
      subtype: 'PROBE',
      stats: { speed: 5000, cargo: 0, troopsCapacity: 0, starFighterCapacity: 0 }
    }
  }
]
const surface = [{ planet: home, units }]
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    selectedPlanet: home,
    player: {
      planets: { principal: home, colonies: [home] },
      race: { maxPlanetsAllowed: 5 },
      perks: [],
      units: surface,
      fleets: [{ isStationed: true, toPlanet: away, units, resources: 0 }]
    }
  })
}))
vi.mock('../store/FleetContext', () => ({
  useFleet: () => ({ fleets: [], currentPlayerFleets: 0, maxPlayerFleets: 1 })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: {} })
}))
vi.mock('../hooks/useExplorePlanet', () => ({
  default: () => ({
    probesInThePlanet: units,
    hasFleetSlotsAvailable: true,
    amountOfProbesInThePlanet: 1
  })
}))
vi.mock('../components/dialogs/ExplorePlanetDialog', () => ({ default: () => null }))
vi.mock('../components/planet-card/PlanetCard', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <section data-testid="card">{children}</section>
  )
}))
vi.mock('../endpoints/game/galaxyEndpoints', () => ({
  getGalaxy: vi.fn(async () => ({ data: { planets: [target] } }))
}))

it('keeps the selected planet as origin when sending a fleet from a planet card', async () => {
  render(
    <TranslationsProvider>
      <GameGalaxiesPage />
    </TranslationsProvider>
  )
  const card = within(await screen.findByTestId('card'))
  const buttons = card.getAllByRole('button')
  expect(buttons).toHaveLength(2)
  expect(buttons[0]).toHaveAccessibleName('Explorar planeta 1:1:1:3')
  expect(buttons[1]).toHaveAccessibleName('Enviar flota al planeta 1:1:1:3')
  fireEvent.click(buttons[1])
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Origen Base · 1:1:1:1' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  fireEvent.click(dialog.getByAltText('Probe'))
  expect(dialog.getByRole('spinbutton', { name: 'Probe' })).toHaveValue(1)
  const shortcut = dialog.getByRole('button', { name: 'Destino Station · 1:2:1:1' })
  expect(shortcut).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(shortcut)
  expect(shortcut).toHaveAttribute('aria-pressed', 'true')
  expect(dialog.getByRole('spinbutton', { name: 'Sector' })).toHaveValue(2)
  expect(dialog.getByRole('spinbutton', { name: 'Probe' })).toHaveValue(1)
  fireEvent.change(dialog.getByRole('spinbutton', { name: 'Sector' }), {
    target: { value: '1' }
  })
  expect(dialog.getByRole('button', { name: 'Enviar flota' })).toBeEnabled()
  expect(dialog.getByText('Atacar')).toBeInTheDocument()
  fireEvent.change(dialog.getByRole('spinbutton', { name: 'Planeta' }), {
    target: { value: '3' }
  })
  expect(dialog.getByText('Enviar flota al planeta 1:1:1:3')).toBeInTheDocument()
})

it('shows rival conquests with their countdown and reloads the planet after the end', async () => {
  const response = (conquests: { conqueror: string; allianceName?: string; endsAt: number }[]) =>
    ({ data: { planets: [{ ...target, conquests }] } }) as unknown as Awaited<
      ReturnType<typeof getGalaxy>
    >
  vi.mocked(getGalaxy)
    .mockClear()
    .mockResolvedValueOnce(
      response([
        { conqueror: 'raider', allianceName: 'Pirates', endsAt: Date.now() + 1_000 },
        { conqueror: 'lonely', endsAt: Date.now() + 3_600_000 }
      ])
    )
    .mockResolvedValueOnce(response([]))
  render(
    <TranslationsProvider>
      <GameGalaxiesPage />
    </TranslationsProvider>
  )
  expect(await screen.findByText('Conquista de raider [Pirates]')).toBeInTheDocument()
  expect(screen.getByText('Conquista de lonely')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByTestId('conquest-countdown')).not.toBeInTheDocument(), {
    timeout: 4_500
  })
  expect(getGalaxy).toHaveBeenCalledTimes(2)
})
