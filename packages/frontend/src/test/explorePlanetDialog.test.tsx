import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, Mock } from 'vitest'

import { UnitType } from 'game-api-microservice/src/types/Unit'

import { TranslationsProvider } from '../store/TranslationContext'
import ExplorePlanetDialog from '../components/dialogs/ExplorePlanetDialog'
import { usePlayer } from '../store/PlayerContext'
import { useFleet } from '../store/FleetContext'

vi.mock('../store/PlayerContext', () => ({ usePlayer: vi.fn() }))
vi.mock('../store/FleetContext', () => ({ useFleet: vi.fn() }))

const probeUnit: UnitType = {
  name: 'SPACESHIP_PIRATE_RECON_DRONE_NAME',
  description: 'SPACESHIP_PIRATE_RECON_DRONE_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  type: 'SPACESHIP',
  subtype: 'PROBE',
  resourceCost: 100,
  energyCost: 25,
  buildBaseTime: 100_000,
  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 10_000,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },
  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,
  requirements: { researches: [] },
  specials: [],
  bonus: {}
}

const selectedPlanet = {
  name: 'Origin planet',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 }
}

function mockContexts({ probes = 3, currentPlayerFleets = 0, explorePlanetFleet = vi.fn() } = {}) {
  ;(usePlayer as Mock).mockReturnValue({
    player: { perks: [] },
    selectedPlanet
  })
  ;(useFleet as Mock).mockReturnValue({
    explorePlanetFleet,
    unitsInThePlanet: probes > 0 ? [{ unit: probeUnit, amount: probes }] : [],
    currentPlayerFleets,
    maxPlayerFleets: 1
  })

  return explorePlanetFleet
}

function renderDialog(onExplorePlanet = vi.fn(), onClose = vi.fn()) {
  render(
    <TranslationsProvider>
      <ExplorePlanetDialog
        isOpen
        onClose={onClose}
        initialCoordinates={{ galaxy: 1, sector: 1, system: 1, planet: 2 }}
        onExplorePlanet={onExplorePlanet}
      />
    </TranslationsProvider>
  )
}

describe('explore planet dialog', () => {
  it('sends a single probe without resources to the selected coordinates', async () => {
    const explorePlanetFleet = mockContexts()
    explorePlanetFleet.mockResolvedValue({ status: 'PROCESSED', errorDetails: null })

    const onExplorePlanet = vi.fn()
    const onClose = vi.fn()

    renderDialog(onExplorePlanet, onClose)

    // travel duration: (50_000 + 20_000) / 10_000 = 7 seconds
    expect(screen.getByText('Duración del viaje: 00:00:07')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Enviar sonda'))

    await waitFor(() => expect(onClose).toHaveBeenCalled())

    expect(explorePlanetFleet).toHaveBeenCalledWith(
      [{ unitName: probeUnit.name, amount: 1 }],
      selectedPlanet.coordinates,
      { galaxy: 1, sector: 1, system: 1, planet: 2 }
    )
    expect(onExplorePlanet).toHaveBeenCalledWith({
      severity: 'success',
      message: 'Sonda enviada al planeta 1:1:1:2'
    })
  })

  it('disables the send button without probes in the planet', () => {
    mockContexts({ probes: 0 })

    renderDialog()

    expect(screen.getByText('Enviar sonda').closest('button')).toBeDisabled()
    expect(screen.getAllByText('No hay sondas disponibles en este planeta').length).toBeGreaterThan(
      0
    )
  })

  it('disables the send button without fleet slots available', () => {
    mockContexts({ currentPlayerFleets: 1 })

    renderDialog()

    expect(screen.getByText('Enviar sonda').closest('button')).toBeDisabled()
    expect(screen.getByText('No hay flotas disponibles (1 / 1)')).toBeInTheDocument()
  })

  it('disables the send button for the origin planet', () => {
    mockContexts()

    renderDialog()

    fireEvent.change(screen.getByLabelText('Planeta'), { target: { value: '1' } })

    expect(screen.getByText('Enviar sonda').closest('button')).toBeDisabled()
    expect(screen.getByText('No puedes explorar el planeta de origen')).toBeInTheDocument()
  })

  it('shows the error if the probe could not be sent', async () => {
    const explorePlanetFleet = mockContexts()
    explorePlanetFleet.mockResolvedValue({
      status: 'ERROR',
      errorDetails: 'invalid amount of active fleets'
    })

    const onClose = vi.fn()

    renderDialog(vi.fn(), onClose)

    fireEvent.click(screen.getByText('Enviar sonda'))

    expect(
      await screen.findByText(
        'No se pudo enviar la sonda al planeta 1:1:1:2: invalid amount of active fleets'
      )
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
