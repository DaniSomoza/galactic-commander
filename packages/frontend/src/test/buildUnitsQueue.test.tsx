import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import type { UnitType, UnitTypes } from 'game-api-microservice/src/types/Unit'

import BuildUnitsQueue from '../components/build-units-queue/BuildUnitsQueue'
import { TranslationsProvider } from '../store/TranslationContext'

const mockPlayer = vi.hoisted(() => vi.fn())
vi.mock('../store/PlayerContext', () => ({ usePlayer: mockPlayer }))

const NOW = 1_800_000_000_000

function renderQueue(unitType: UnitTypes, executeTaskAt?: number) {
  const units = [
    { name: 'Slow', type: unitType, buildBaseTime: 120_000 },
    { name: 'Fast', type: unitType, buildBaseTime: 20_000 }
  ] as UnitType[]
  const build = {
    activeBuild: executeTaskAt && { executeTaskAt },
    queue: [
      { unitName: 'Slow', amount: 2 },
      { unitName: 'Fast', amount: 3 },
      { unitName: 'Slow', amount: 1 }
    ]
  }
  mockPlayer.mockReturnValue({
    units,
    player: {
      perks: [{ bonus: { FLEET_BUILDING_BONUS: 100 } }, { bonus: { DEFENSES_BUILDING_BONUS: 300 } }]
    },
    selectedPlanet: { unitBuild: { troops: build, spaceships: build, defenses: build } }
  })
  render(
    <TranslationsProvider>
      <BuildUnitsQueue unitType={unitType} />
    </TranslationsProvider>
  )
  return screen.getAllByText(/^\d\d:\d\d:\d\d$/).map(({ textContent }) => textContent)
}

beforeEach(() => vi.spyOn(Date, 'now').mockReturnValue(NOW))
afterEach(() => vi.restoreAllMocks())

it.each<[UnitTypes, string[]]>([
  ['TROOP', ['00:05:00', '00:06:00', '00:08:00']],
  ['SPACESHIP', ['00:03:00', '00:03:30', '00:04:30']],
  ['DEFENSE', ['00:02:00', '00:02:15', '00:02:45']]
])('adds the active build and the previous units of the queue (%s)', (unitType, countdowns) => {
  expect(renderQueue(unitType, NOW + 60_000)).toEqual(countdowns)
})

it('starts to count now without an active build', () => {
  expect(renderQueue('TROOP')).toEqual(['00:04:00', '00:05:00', '00:07:00'])
})
