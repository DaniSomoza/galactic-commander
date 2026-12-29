import { render, screen } from '@testing-library/react'
import humanUnits from 'game-engine/src/assets/units/humans/humanUnits'
import type { PlayerType } from 'game-api-microservice/src/types/Player'
import type { UnitType } from 'game-api-microservice/src/types/Unit'

import UnitStats from '../components/unit-stats/UnitStats'
import { ThemeProvider } from '../store/ThemeContext'
import { TranslationsProvider } from '../store/TranslationContext'

const SURFACE = 'Defensa de superficie'
const ORBIT = 'Defensa de órbita'

function renderStats(subtype: string) {
  const unit = humanUnits.find((unit) => unit.subtype === subtype) as unknown as UnitType
  render(
    <TranslationsProvider>
      <ThemeProvider>
        <UnitStats unit={unit} player={{ perks: [] } as unknown as PlayerType} />
      </ThemeProvider>
    </TranslationsProvider>
  )
}

it.each([
  ['GROUND_DEFENSE', SURFACE, ORBIT],
  ['ORBITAL_DEFENSE', ORBIT, SURFACE]
])('shows where a %s is', (subtype, label, other) => {
  renderStats(subtype)

  expect(screen.getByText(label)).toBeInTheDocument()
  expect(screen.queryByText(other)).not.toBeInTheDocument()
})

it('does not show it for a troop', () => {
  renderStats('INFANTRY')

  expect(screen.queryByText(SURFACE)).not.toBeInTheDocument()
  expect(screen.queryByText(ORBIT)).not.toBeInTheDocument()
})
