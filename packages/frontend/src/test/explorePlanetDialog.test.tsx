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

function mockContexts({
  probe = probeUnit,
  probes = 3,
  currentPlayerFleets = 0,
  raceProbes = true,
  explorePlanetFleet = vi.fn()
} = {}) {
  ;(usePlayer as Mock).mockReturnValue({
    player: { perks: [] },
    selectedPlanet,
    units: raceProbes ? [probe] : []
  })
  ;(useFleet as Mock).mockReturnValue({
    explorePlanetFleet,
    unitsInThePlanet: probes > 0 ? [{ unit: probe, amount: probes }] : [],
    currentPlayerFleets,
    maxPlayerFleets: 1
  })

  return explorePlanetFleet
}

const TARGET_COORDINATES = { galaxy: 1, sector: 1, system: 1, planet: 2 }

function renderDialog(onExplorePlanet = vi.fn(), onClose = vi.fn()) {
  render(
    <TranslationsProvider>
      <ExplorePlanetDialog
        isOpen
        onClose={onClose}
        initialCoordinates={TARGET_COORDINATES}
        onExplorePlanet={onExplorePlanet}
      />
    </TranslationsProvider>
  )
}

function toDateTimeLocal(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => value.toString().padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function getSendButton() {
  return screen.getByText('Enviar sonda').closest('button')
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
      TARGET_COORDINATES,
      undefined,
      false
    )
    expect(onExplorePlanet).toHaveBeenCalledWith({
      severity: 'success',
      message: 'Sonda enviada al planeta 1:1:1:2'
    })
  })

  it('sends an automatic exploration and explains how it works', async () => {
    const explorePlanetFleet = mockContexts()
    explorePlanetFleet.mockResolvedValue({ status: 'PROCESSED', errorDetails: null })
    renderDialog()
    expect(screen.queryByText(/siguiente planeta sin explorar/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Exploración automática'))
    expect(screen.getByText(/siguiente planeta sin explorar/)).toBeInTheDocument()
    fireEvent.click(screen.getByText('Enviar sonda'))
    await waitFor(() =>
      expect(explorePlanetFleet).toHaveBeenCalledWith(
        [{ unitName: probeUnit.name, amount: 1 }],
        selectedPlanet.coordinates,
        TARGET_COORDINATES,
        undefined,
        true
      )
    )
  })

  it('shows a warning (but allows to send the fleet) without probes in the planet', () => {
    mockContexts({ probes: 0 })

    renderDialog()

    expect(getSendButton()).toBeEnabled()
    expect(
      screen.getByText(
        'Ahora mismo no tienes sondas de este tipo en este planeta: la exploración fallará'
      )
    ).toBeInTheDocument()
  })

  it('shows a warning (but allows to send the fleet) without fleet slots available', () => {
    mockContexts({ currentPlayerFleets: 1 })

    renderDialog()

    expect(getSendButton()).toBeEnabled()
    expect(
      screen.getByText(
        'Ahora mismo no tienes huecos de flota libres (1 / 1): la exploración fallará'
      )
    ).toBeInTheDocument()
  })

  it('blocks a stationary probe and explains why', () => {
    mockContexts({ probe: { ...probeUnit, stats: { ...probeUnit.stats, speed: 0 } } })
    renderDialog()
    expect(getSendButton()).toBeDisabled()
    expect(screen.getAllByText(/velocidad de flota no válida/i).length).toBeGreaterThan(0)
  })

  it('disables the send button if the race has no exploration units', () => {
    mockContexts({ probes: 0, raceProbes: false })

    renderDialog()

    expect(getSendButton()).toBeDisabled()
    expect(screen.getAllByText('Tu raza no tiene unidades de exploración').length).toBeGreaterThan(
      0
    )
  })

  it('disables the send button for the origin planet', () => {
    mockContexts()

    renderDialog()

    fireEvent.change(screen.getByLabelText('Planeta'), { target: { value: '1' } })

    expect(getSendButton()).toBeDisabled()
    expect(screen.getByText('No puedes explorar el planeta de origen')).toBeInTheDocument()
  })

  it('schedules the exploration even without probes in the planet', async () => {
    const explorePlanetFleet = mockContexts({ probes: 0 })
    explorePlanetFleet.mockResolvedValue({ status: 'PENDING', errorDetails: null })

    const onExplorePlanet = vi.fn()
    const onClose = vi.fn()

    renderDialog(onExplorePlanet, onClose)

    fireEvent.click(screen.getByLabelText('Programar'))

    const scheduleDate = toDateTimeLocal(Date.now() + 60 * 60 * 1_000)

    fireEvent.change(screen.getByLabelText('Fecha de ejecución'), {
      target: { value: scheduleDate }
    })

    expect(
      screen.getByText(
        'Ahora mismo no tienes sondas de este tipo en este planeta. Si no las tienes en el momento de la ejecución, la exploración fallará'
      )
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText('Programar exploración'))

    await waitFor(() => expect(onClose).toHaveBeenCalled())

    const executeTaskAt = new Date(scheduleDate).getTime()

    expect(explorePlanetFleet).toHaveBeenCalledWith(
      [{ unitName: probeUnit.name, amount: 1 }],
      selectedPlanet.coordinates,
      TARGET_COORDINATES,
      executeTaskAt,
      false
    )
    expect(onExplorePlanet).toHaveBeenCalledWith({
      severity: 'success',
      message: expect.stringContaining('Exploración del planeta 1:1:1:2 programada para el')
    })
  })

  it('disables the schedule button for past dates', () => {
    mockContexts()

    renderDialog()

    fireEvent.click(screen.getByLabelText('Programar'))

    fireEvent.change(screen.getByLabelText('Fecha de ejecución'), {
      target: { value: toDateTimeLocal(Date.now() - 60 * 60 * 1_000) }
    })

    expect(screen.getByText('Programar exploración').closest('button')).toBeDisabled()
    expect(screen.getByText('La fecha de ejecución debe ser futura')).toBeInTheDocument()
  })

  it('shows the translated error if the probe could not be sent', async () => {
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
        'No se pudo enviar la sonda al planeta 1:1:1:2: no había huecos de flota libres'
      )
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
