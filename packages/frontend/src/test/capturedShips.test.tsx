import { render, screen } from '@testing-library/react'

import { PlayerType } from 'game-api-microservice/src/types/Player'

import FleetDetails from '../components/active-fleet/FleetDetails'
import { TranslationsProvider } from '../store/TranslationContext'

// a pirate who owns Kuat, the planet of the star destroyers
const player = {
  race: { name: 'PIRATES_RACE_NAME' },
  planets: { colonies: [{ units: [] }, { units: [{ name: 'SPACESHIP_STAR_DESTROYER_NAME' }] }] }
} as unknown as PlayerType

function isMarked(name: string, origin: { raceName?: string; isSpecial?: boolean }) {
  render(
    <TranslationsProvider>
      <FleetDetails
        units={[{ unit: { name, type: 'SPACESHIP', isHero: false, ...origin }, amount: 3 }]}
        player={player}
        details={[]}
      />
    </TranslationsProvider>
  )
  return screen.queryByLabelText('Nave capturada') !== null
}

it.each([
  [
    'of another race',
    true,
    'SPACESHIP_HUMAN_IMPERIAL_FRIGATE_NAME',
    { raceName: 'HUMANS_RACE_NAME' }
  ],
  ['of its own race', false, 'SPACESHIP_PIRATE_CRUISER_NAME', { raceName: 'PIRATES_RACE_NAME' }],
  ['of a neutral garrison', true, 'SPACESHIP_INDEPENDENT_INTERCEPTOR_NAME', {}],
  ['of a foreign special planet', true, 'SPACESHIP_AURORA_NAME', { isSpecial: true }],
  ['of its special planet', false, 'SPACESHIP_STAR_DESTROYER_NAME', { isSpecial: true }]
])('a ship %s is marked as captured: %s', (_, marked, name, origin) => {
  expect(isMarked(name, origin)).toBe(marked)
})
