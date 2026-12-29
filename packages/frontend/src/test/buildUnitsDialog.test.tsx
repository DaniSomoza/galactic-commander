import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { independentFighters } from 'game-engine/src/assets/units/independent/independentUnits'
import pirates from 'game-engine/src/assets/races/pirates'
import arrakisUnits from 'game-engine/src/assets/units/specials/arrakisUnits'
import type { UnitType } from 'game-api-microservice/src/types/Unit'

import BuildUnitsDialog from '../components/dialogs/BuildUnitsDialog'
import { ThemeProvider } from '../store/ThemeContext'
import { TranslationsProvider } from '../store/TranslationContext'

const mockPlayer = vi.hoisted(() => vi.fn())
const starBuildUnits = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('../store/PlayerContext', () => ({ usePlayer: mockPlayer }))
vi.mock('../store/PlayerResourcesContext', () => ({
  usePlayerResources: () => ({ resources: { '1:1:1:1': 2_000 } })
}))
vi.mock('../store/buildUnitsContext', () => ({ useBuildUnits: () => ({ starBuildUnits }) }))
vi.mock('../store/FleetContext', () => ({ useFleet: () => ({ unitsInThePlanet: [] }) }))

const findUnit = (name: string) => {
  const unit = [...pirates.units, ...arrakisUnits].find((unit) => unit.name === name)!
  return { ...unit, requirements: { researches: [] } } as unknown as UnitType
}
const cadet = findUnit('TROOP_PIRATE_CADET_NAME')
const cannon = findUnit('DEFENSE_PIRATE_LASER_CANNON_NAME')
// the only defense with energy cost
const sandworm = findUnit('DEFENSE_SANDWORM_NAME')
const fighter = findUnit('SPACESHIP_PIRATE_SCRAP_FIGHTER_NAME')

// Ships that use the given energy, of a maximum of 1,000.
function renderDialog(unitToBuild: UnitType, energy: number) {
  const ships = { ...independentFighters[1], energyCost: energy }
  const coordinates = { galaxy: 1, sector: 1, system: 1, planet: 1 }
  const planet = {
    name: 'Arrakis',
    coordinates,
    units: arrakisUnits,
    unitBuild: { troops: {}, spaceships: {}, defenses: {} }
  }
  mockPlayer.mockReturnValue({
    selectedPlanet: planet,
    player: {
      race: pirates,
      perks: [],
      researches: { researched: [] },
      planets: { principal: planet, colonies: [planet] },
      units: [{ planet, units: [{ unit: ships, amount: 1 }] }],
      fleets: []
    }
  })
  render(
    <TranslationsProvider>
      <ThemeProvider>
        <BuildUnitsDialog unitToBuild={unitToBuild} setUnitToBuild={vi.fn()} isOpen />
      </ThemeProvider>
    </TranslationsProvider>
  )
}

const amountInput = () => screen.getByLabelText('Amount of units to build')
const buildButton = () => screen.getByText('Build Units')
const setAmount = (value: string) => fireEvent.change(amountInput(), { target: { value } })
const setMaxAmount = () => fireEvent.click(screen.getByText('MAX'))

beforeEach(() => starBuildUnits.mockClear())

it.each([
  ['troops', cadet, '40'],
  ['defenses', cannon, '10'],
  ['defenses with energy cost', sandworm, '2']
])('builds %s with an excess of energy', async (_, unit, max) => {
  renderDialog(unit, 1_170)
  setAmount('1')

  expect(screen.queryByText('no enough energy')).not.toBeInTheDocument()
  expect(buildButton()).toBeEnabled()

  setMaxAmount()
  expect(amountInput()).toHaveValue(max)

  fireEvent.click(buildButton())
  await vi.waitFor(() => expect(starBuildUnits).toHaveBeenCalledWith(unit.name, Number(max)))
})

it('does not build ships with an excess of energy', () => {
  renderDialog(fighter, 1_170)
  setAmount('1')

  expect(screen.getByText('no enough energy')).toBeInTheDocument()
  expect(buildButton()).toBeDisabled()

  setMaxAmount()
  expect(amountInput()).toHaveValue('')
  expect(buildButton()).toBeDisabled()
})

it('builds ships with enough energy and resources', async () => {
  renderDialog(fighter, 500)
  setAmount('2')

  expect(buildButton()).toBeEnabled()
  fireEvent.click(buildButton())
  await vi.waitFor(() => expect(starBuildUnits).toHaveBeenCalledWith(fighter.name, 2))
})

it.each([
  ['population', cadet, '41'],
  ['resources', cannon, '11']
])('keeps the limit of %s', (limit, unit, amount) => {
  renderDialog(unit, 1_170)
  setAmount(amount)

  expect(screen.getByText(`no enough ${limit}`)).toBeInTheDocument()
  expect(buildButton()).toBeDisabled()
})
