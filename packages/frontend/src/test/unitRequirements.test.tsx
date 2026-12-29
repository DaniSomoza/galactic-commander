import { render, screen } from '@testing-library/react'
import type { UnitTypes } from 'game-api-microservice/src/types/Unit'

import UnitRequirements from '../components/unit-requirements/UnitRequirements'
import { ThemeProvider } from '../store/ThemeContext'
import { TranslationsProvider } from '../store/TranslationContext'

function renderRequirements(type: UnitTypes, isSpecial: boolean) {
  render(
    <TranslationsProvider>
      <ThemeProvider>
        <UnitRequirements
          unit={{ name: 'Unit', type, isSpecial }}
          planetName="PLANET_ARRAKIS_NAME"
          unitRequirements={{ isUnitAvailable: true, requirements: [] }}
        />
      </ThemeProvider>
    </TranslationsProvider>
  )
}

it.each<[UnitTypes, string]>([
  ['TROOP', 'Puedes entrenar esta unidad aquí porque controlas Arrakis'],
  ['SPACESHIP', 'Puedes construir esta unidad aquí porque controlas Arrakis'],
  ['DEFENSE', 'Puedes construir esta unidad aquí porque controlas Arrakis']
])('says that a special %s is available for the control of the planet', (type, text) => {
  renderRequirements(type, true)

  expect(screen.getByText(text)).toBeInTheDocument()
})

it('does not say it for a unit of the race', () => {
  renderRequirements('TROOP', false)

  expect(screen.queryByText(/porque controlas/)).not.toBeInTheDocument()
})
