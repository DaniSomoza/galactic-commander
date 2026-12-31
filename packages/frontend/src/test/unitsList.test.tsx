import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import humanUnits from 'game-engine/src/assets/units/humans/humanUnits'
import { independentFighters } from 'game-engine/src/assets/units/independent/independentUnits'
import pirates from 'game-engine/src/assets/races/pirates'
import arrakisUnits from 'game-engine/src/assets/units/specials/arrakisUnits'
import type { UnitTypes } from 'game-api-microservice/src/types/Unit'

import UnitsList from '../components/units-list/UnitsList'
import { FleetProvider } from '../store/FleetContext'
import { ThemeProvider } from '../store/ThemeContext'
import { TranslationsProvider } from '../store/TranslationContext'
import spanish from '../translations/spanish.json'

const mockPlayer = vi.hoisted(() => vi.fn())
vi.mock('../store/PlayerContext', () => ({ usePlayer: mockPlayer }))

type Unit = (typeof humanUnits)[number]
type Inventory = [unit: Unit, amount: number][]

const translations = spanish as Record<string, string>
const lines = { troops: {}, spaceships: {}, defenses: {} }
const capital = {
  name: 'Tortuga',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 },
  unitBuild: lines,
  units: [] as Unit[]
}
const arrakis = {
  name: 'PLANET_ARRAKIS_NAME',
  coordinates: { galaxy: 1, sector: 1, system: 1, planet: 2 },
  unitBuild: lines,
  units: arrakisUnits
}

const findUnit = (units: Unit[], name: string) => units.find((unit) => unit.name === name)!
const [patrol, interceptor] = independentFighters
const pirateFighter = findUnit(pirates.units, 'SPACESHIP_PIRATE_SCRAP_FIGHTER_NAME')
const fremen = findUnit(arrakisUnits, 'TROOP_FREMEN_NAME')
const sandworm = findUnit(arrakisUnits, 'DEFENSE_SANDWORM_NAME')
const humanFrigate = humanUnits.find(({ subtype }) => subtype === 'FRIGATE')!

// The list of a planet of a pirate, who also has Arrakis.
function getList(
  type: UnitTypes,
  { inCapital = [], inArrakis = [] }: { inCapital?: Inventory; inArrakis?: Inventory },
  selectedPlanet = capital
) {
  const getUnits = (inventory: Inventory) => inventory.map(([unit, amount]) => ({ unit, amount }))
  mockPlayer.mockReturnValue({
    selectedPlanet,
    player: {
      race: pirates,
      perks: [],
      researches: { researched: [] },
      planets: { principal: capital, colonies: [capital, arrakis] },
      units: [
        { planet: capital, units: getUnits(inCapital) },
        { planet: arrakis, units: getUnits(inArrakis) }
      ],
      fleets: [{ isStationed: false, units: getUnits([[humanUnits[0], 9]]) }]
    }
  })
  return (
    <TranslationsProvider>
      <ThemeProvider>
        <FleetProvider>
          <UnitsList unitType={type} />
        </FleetProvider>
      </ThemeProvider>
    </TranslationsProvider>
  )
}

const getImages = ({ name }: Unit) => screen.queryAllByRole('img', { name: translations[name] })

// everything about the unit, up to its description
function getUnit(unit: Unit) {
  const description = screen.getByText(translations[unit.description])
  let element = description.parentElement!
  while (!within(element).queryByRole('img', { name: translations[unit.name] })) {
    element = element.parentElement!
  }
  return within(element)
}

function expectOnlyToUse(unit: Unit, amount: string, isCaptured: boolean) {
  const card = getUnit(unit)
  expect(card.getByText(amount)).toBeInTheDocument()
  expect(card.queryAllByLabelText('Nave capturada')).toHaveLength(isCaptured ? 1 : 0)
  // the complete stats
  for (const value of [unit.stats.attack, unit.stats.health, unit.resourceCost]) {
    expect(card.getAllByText(value.toLocaleString('es-ES')).length).toBeGreaterThan(0)
  }
  // neither buttons nor requirements
  expect(card.queryAllByRole('button')).toHaveLength(0)
  expect(card.queryByText('Unidad disponible')).not.toBeInTheDocument()
  expect(card.queryByText('Unidad no disponible')).not.toBeInTheDocument()
}

it('shows the captured ships with the others, only to use them', () => {
  render(
    getList('SPACESHIP', {
      inCapital: [
        [patrol, 57],
        [interceptor, 31],
        [humanFrigate, 23]
      ]
    })
  )

  expectOnlyToUse(patrol, '57', true)
  expectOnlyToUse(interceptor, '31', true)
  expectOnlyToUse(humanFrigate, '23', true)
  expect(screen.queryByText('Otras naves en el planeta')).not.toBeInTheDocument()

  // after the catalogue
  const names = screen.getAllByRole('img').map((image) => image.getAttribute('alt'))
  const catalog = pirates.units.filter((unit) => unit.type === 'SPACESHIP')
  expect(names).toHaveLength(catalog.length + 3)
  expect(names.slice(-3)).toEqual(
    [patrol, interceptor, humanFrigate].map(({ name }) => translations[name])
  )
})

it.each<[UnitTypes, Unit]>([
  ['TROOP', fremen],
  ['DEFENSE', sandworm]
])('shows a special %s in another planet, where it cannot be built', (type, unit) => {
  render(getList(type, { inCapital: [[unit, 57]] }))

  expectOnlyToUse(unit, '57', false)
})

it('updates the units and their controls with the planet', () => {
  const inventory = { inCapital: [[fremen, 57]], inArrakis: [[fremen, 31]] } as {
    inCapital: Inventory
    inArrakis: Inventory
  }
  const { rerender } = render(getList('TROOP', inventory, arrakis))
  expect(getImages(fremen)).toHaveLength(1)
  expect(getUnit(fremen).getByText('31')).toBeInTheDocument()
  expect(getUnit(fremen).getByText('Unidad disponible')).toBeInTheDocument()
  expect(getUnit(fremen).getByRole('button', { name: 'Construir' })).toBeEnabled()

  rerender(getList('TROOP', inventory))
  expect(getImages(fremen)).toHaveLength(1)
  expectOnlyToUse(fremen, '57', false)
})

it('does not show the units of other planets, of the fleets or of another type', () => {
  render(getList('SPACESHIP', { inCapital: [[fremen, 5]], inArrakis: [[patrol, 5]] }))

  expect(getImages(patrol)).toHaveLength(0)
  expect(getImages(fremen)).toHaveLength(0)
  expect(getImages(humanUnits[0])).toHaveLength(0)
})

it('keeps the units of the catalogue without units, but not the others', () => {
  const { rerender } = render(getList('SPACESHIP', { inCapital: [[patrol, 1]] }))
  expect(getImages(patrol)).toHaveLength(1)

  rerender(getList('SPACESHIP', { inCapital: [[patrol, 0]] }))
  expect(getImages(patrol)).toHaveLength(0)
  expect(getImages(pirateFighter)).toHaveLength(1)
})

it('shows a unit of the catalogue once, with its requirements and its controls', () => {
  render(getList('SPACESHIP', { inCapital: [[pirateFighter, 57]] }))

  expect(getImages(pirateFighter)).toHaveLength(1)
  const card = getUnit(pirateFighter)
  expect(card.getByText('57')).toBeInTheDocument()
  expect(card.queryByLabelText('Nave capturada')).not.toBeInTheDocument()
  // the player does not have its researches
  expect(card.getByText('Unidad no disponible')).toBeInTheDocument()
  expect(card.getByRole('button', { name: 'Construir' })).toBeDisabled()
})

it('shows first the available units, and in each group the ones with more requirements', () => {
  const list = getList('SPACESHIP', {})
  const { player, selectedPlanet } = mockPlayer()
  // the researches of the brigantine, which are also enough for some weaker ships
  const brigantine = findUnit(pirates.units, 'SPACESHIP_PIRATE_BRIGANTINE_NAME')
  const researched = brigantine.requirements.researches
  mockPlayer.mockReturnValue({ player: { ...player, researches: { researched } }, selectedPlanet })
  render(list)

  const ships = screen.getAllByRole('img').map((image) => {
    return pirates.units.find(({ name }) => translations[name] === image.getAttribute('alt'))!
  })
  const getLevels = (units: Unit[]) =>
    units.map(({ requirements }) => requirements.researches.reduce((sum, r) => sum + r.level, 0))
  const isAvailable = (unit: Unit) => getUnit(unit).queryByText('Unidad no disponible') === null
  const firstLocked = ships.findIndex((ship) => !isAvailable(ship))

  expect(ships[0]).toBe(brigantine)
  expect(firstLocked).toBeGreaterThan(1)
  expect(ships.slice(firstLocked).some(isAvailable)).toBe(false)
  for (const group of [ships.slice(0, firstLocked), ships.slice(firstLocked)]) {
    const levels = getLevels(group)
    expect(levels).toEqual([...levels].sort((a, b) => b - a))
  }
})
