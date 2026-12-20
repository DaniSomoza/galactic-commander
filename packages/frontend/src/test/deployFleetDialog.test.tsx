import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import type { PlayerType } from 'game-api-microservice/src/types/Player'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import { TranslationsProvider } from '../store/TranslationContext'
import DeployFleetDialog from '../components/dialogs/DeployFleetDialog'

const deployFleet = vi.fn()
vi.mock('../store/FleetContext', () => ({
  useFleet: () => ({ deployFleet, currentPlayerFleets: 0, maxPlayerFleets: 1 })
}))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: { '1:1:1:1': 70 } })
}))

const origin = { name: 'Base', coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 } }
const target = { isExplored: true, coordinates: { ...origin.coordinates, planet: 2 } } as PlanetType
function open(own = true, neutral = false, fighterSpeed = 0) {
  const player = {
    planets: { principal: origin, colonies: own ? [origin] : [] },
    perks: [],
    units: [
      {
        planet: { ...origin, isExplored: true, ownerId: neutral ? null : 'other', resources: 12 },
        units: [
          {
            amount: 2,
            unit: {
              name: 'Ship',
              type: 'SPACESHIP',
              stats: { speed: 5000, cargo: 50, troopsCapacity: 4, starFighterCapacity: 2 }
            }
          },
          {
            amount: 12,
            unit: {
              name: 'Troop',
              type: 'TROOP',
              stats: { cargo: 0, troopsCapacity: 0, starFighterCapacity: 0 }
            }
          },
          ...(neutral
            ? [
                {
                  amount: 3,
                  unit: {
                    name: 'Fighter',
                    type: 'SPACESHIP',
                    subtype: 'STAR_FIGHTER',
                    stats: {
                      speed: fighterSpeed,
                      cargo: 0,
                      troopsCapacity: 0,
                      starFighterCapacity: 0
                    }
                  }
                }
              ]
            : []),
          { amount: 1, unit: { name: 'Defense', type: 'DEFENSE' } }
        ]
      }
    ]
  } as unknown as PlayerType
  const onSent = vi.fn()
  render(
    <TranslationsProvider>
      <DeployFleetDialog target={target} player={player} onClose={vi.fn()} onSent={onSent} />
    </TranslationsProvider>
  )
  return onSent
}
it('checks seats, cargo and stock before sending a mixed deployment', async () => {
  deployFleet.mockResolvedValue({ status: 'PROCESSED' })
  const sent = open()
  const [ships, troops, resources] = screen.getAllByRole('spinbutton')
  expect(screen.getAllByRole('spinbutton')).toHaveLength(3)
  const submit = screen.getByRole('button', { name: 'Desplegar' })
  expect(submit).toBeDisabled()
  fireEvent.change(ships, { target: { value: '1' } })
  fireEvent.change(troops, { target: { value: '6' } })
  expect(submit).toBeDisabled()
  fireEvent.change(ships, { target: { value: '2' } })
  fireEvent.change(resources, { target: { value: '80' } })
  expect(submit).toBeDisabled()
  fireEvent.change(resources, { target: { value: '70' } })
  fireEvent.click(submit)
  expect(deployFleet).toHaveBeenCalledWith({
    fromPlanetCoordinates: origin.coordinates,
    toPlanetCoordinates: target.coordinates,
    resources: 70,
    fleetUnits: [
      { unitName: 'Ship', amount: 2 },
      { unitName: 'Troop', amount: 6 }
    ]
  })
  await waitFor(() => expect(sent).toHaveBeenCalled())
})
it('disables loading resources from a foreign garrison', () => {
  open(false)
  expect(screen.getByRole('spinbutton', { name: 'Recursos' })).toBeDisabled()
})

it('requires a future departure when scheduling a deployment', async () => {
  deployFleet.mockResolvedValue({ status: 'PENDING' })
  const sent = open()
  fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '1' } })
  fireEvent.click(screen.getByLabelText('Programar'))
  const date = screen.getByLabelText('Fecha de ejecución')
  const submit = screen.getByRole('button', { name: 'Programar despliegue' })
  fireEvent.change(date, { target: { value: '2001-01-01T12:00' } })
  expect(submit).toBeDisabled()
  const future = '2099-01-01T12:00'
  fireEvent.change(date, { target: { value: future } })
  fireEvent.click(submit)
  expect(deployFleet).toHaveBeenLastCalledWith(
    expect.objectContaining({ executeTaskAt: new Date(future).getTime() })
  )
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.stringContaining('programado')))
})

it('limits pickups to neutral stock and requires one berth per immobile fighter', () => {
  open(false, true)
  const [ship, fighter, , cargo] = screen.getAllByRole('spinbutton')
  const submit = screen.getByRole('button', { name: 'Desplegar' })
  fireEvent.change(ship, { target: { value: '1' } })
  fireEvent.change(fighter, { target: { value: '3' } })
  expect(submit).toBeDisabled()
  fireEvent.change(fighter, { target: { value: '2' } })
  fireEvent.change(cargo, { target: { value: '13' } })
  expect(submit).toBeDisabled()
  fireEvent.change(cargo, { target: { value: '12' } })
  expect(submit).toBeEnabled()
})

it('allows autonomous fighters alone and with partially available berths', () => {
  open(false, true, 50)
  const [ship, fighter] = screen.getAllByRole('spinbutton')
  const submit = screen.getByRole('button', { name: 'Desplegar' })
  fireEvent.change(fighter, { target: { value: '3' } })
  expect(submit).toBeEnabled()
  expect(screen.getByText(/3 en vuelo autónomo/)).toBeInTheDocument()
  fireEvent.change(ship, { target: { value: '1' } })
  expect(submit).toBeEnabled()
  expect(screen.getByText(/1 en vuelo autónomo/)).toBeInTheDocument()
})
