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
const units = [{ amount: 1, unit: { type: 'SPACESHIP', name: 'Probe', subtype: 'PROBE' } }]
vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({
    selectedPlanet: home,
    player: {
      planets: { principal: home, colonies: [home] },
      perks: [],
      units: [
        { planet: home, units },
        { planet: away, units }
      ]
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
    fireEvent.click(screen.getByRole('button', { name: 'Mover unidades' }))
    fireEvent.click(
      returning ? screen.getByRole('button', { name: 'Volver al planeta principal' }) : buttons[1]
    )
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText(/Station · 1:2:1:1/)).toBeInTheDocument()
    expect(
      dialog.getByText('Enviar flota al planeta ' + (returning ? '1:1:1:1' : '1:1:1:3'))
    ).toBeInTheDocument()
  }
)
