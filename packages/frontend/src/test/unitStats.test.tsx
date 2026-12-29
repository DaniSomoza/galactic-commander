import { render, screen } from '@testing-library/react'
import humanUnits from 'game-engine/src/assets/units/humans/humanUnits'
import type { PlayerType } from 'game-api-microservice/src/types/Player'
import type { UnitType } from 'game-api-microservice/src/types/Unit'

import UnitStats from '../components/unit-stats/UnitStats'
import { ThemeProvider } from '../store/ThemeContext'
import { TranslationsProvider } from '../store/TranslationContext'

const SURFACE = 'Defensa de superficie'
const ORBIT = 'Defensa de órbita'

function renderStats(subtype: string, stats = {}, perks: PlayerType['perks'] = []) {
  const humanUnit = humanUnits.find((unit) => unit.subtype === subtype)!
  const unit = {
    ...humanUnit,
    stats: { ...humanUnit.stats, ...stats }
  } as unknown as UnitType
  render(
    <TranslationsProvider>
      <ThemeProvider>
        <UnitStats unit={unit} player={{ perks } as PlayerType} />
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

it.each([
  ['INFANTRY', ['110', '240', '390']],
  ['FRIGATE', ['140', '300', '480']],
  ['ORBITAL_DEFENSE', ['170', '360', '570']]
])('shows the attack, shield and health of a %s with its own bonuses', (subtype, values) => {
  const bonus = {
    TROOPS_ATTACK_BONUS: 10,
    TROOPS_SHIELD_BONUS: 20,
    TROOPS_HEALTH_BONUS: 30,
    FLEET_ATTACK_BONUS: 40,
    FLEET_SHIELD_BONUS: 50,
    FLEET_HULL_BONUS: 60,
    DEFENSES_ATTACK_BONUS: 70,
    DEFENSES_SHIELD_BONUS: 80,
    DEFENSES_HULL_BONUS: 90
  }
  const perks = [{ bonus }] as unknown as PlayerType['perks']
  renderStats(subtype, { attack: 100, shield: 200, health: 300 }, perks)

  for (const value of values) {
    expect(screen.getByText(value)).toBeInTheDocument()
  }
})
