import { fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { TranslationsProvider } from '../store/TranslationContext'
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
const fighter = { ...units[0].unit, name: 'Fighter', subtype: 'STAR_FIGHTER' }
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
vi.mock('../store/GameInfoContext', () => ({
  useGameInfo: () => ({ selectedUniverse: { name: 'Test' } })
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
  getGalaxy: async () => ({ data: { planets: [target] } })
}))

it.each([true, false])(
  'keeps the garrison as origin when returning home or selecting another card (home=%s)',
  async (returning) => {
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
    fireEvent.click(returning ? screen.getByRole('button', { name: 'Mover unidades' }) : buttons[1])
    const dialog = within(screen.getByRole('dialog'))
    expect(
      dialog.getByRole('button', {
        name: returning ? 'Origen Station · 1:2:1:1' : 'Origen Base · 1:1:1:1'
      })
    ).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(dialog.getByAltText('Probe'))
    expect(dialog.getByRole('spinbutton', { name: 'Probe' })).toHaveValue(1)
    const shortcut = dialog.getByRole('button', {
      name: returning ? 'Destino Base · 1:1:1:1' : 'Destino Station · 1:2:1:1'
    })
    expect(shortcut).toHaveAttribute('aria-pressed', String(returning))
    if (!returning) {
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
    }
    if (returning) {
      fireEvent.change(dialog.getByRole('spinbutton', { name: 'Planeta' }), {
        target: { value: '3' }
      })
      expect(dialog.getByRole('button', { name: 'Enviar flota' })).toBeDisabled()
      await dialog.findByText('Desplegar')
      expect(dialog.getByRole('button', { name: 'Destino Target · 1:1:1:3' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
      expect(dialog.getByRole('button', { name: 'Enviar flota' })).toBeEnabled()
      expect(dialog.getByRole('spinbutton', { name: 'Probe' })).toHaveValue(1)
    }
    expect(dialog.getByText('Enviar flota al planeta 1:1:1:3')).toBeInTheDocument()
  }
)

it('opens an order from mobile fighters on a foreign surface without an orbit', async () => {
  surface.push({ planet: target, units: [{ unit: fighter, amount: 2 }] })
  try {
    render(
      <TranslationsProvider>
        <GameGalaxiesPage />
      </TranslationsProvider>
    )
    await screen.findByTestId('card')
    fireEvent.click(
      within(screen.getByText(/2 × Fighter/).parentElement!).getByRole('button', {
        name: 'Mover unidades'
      })
    )
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByRole('button', { name: 'Origen Target · 1:1:1:3' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    fireEvent.click(dialog.getByAltText('Fighter'))
    expect(dialog.getByRole('button', { name: 'Enviar flota' })).toBeEnabled()
    expect(dialog.getByRole('spinbutton', { name: 'Recursos' })).toBeDisabled()
  } finally {
    surface.pop()
  }
})
