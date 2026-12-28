import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'

import EnergyLabel from '../components/energy-label/EnergyLabel'
import { PlayerResourcesProvider, usePlayerResources } from '../store/PlayerResourcesContext'
import { TranslationsProvider } from '../store/TranslationContext'

const NOW = 1_700_000_000_000

const player = {
  race: { baseFleetEnergy: 1_000 },
  researches: { researched: [{ research: { isFleetEnergyResearch: true }, level: 5 }] },
  perks: [{ bonus: { RESOURCE_PRODUCTION_BONUS: 20 } }],
  units: [{ units: [{ unit: { energyCost: 50 }, amount: 700 }] }],
  fleets: [],
  planets: {
    colonies: [
      {
        coordinates: { galaxy: 1, sector: 2, system: 3, planet: 4 },
        unitBuild: { troops: {}, spaceships: {}, defenses: {} },
        resources: 500,
        resourceQuality: 1_000,
        lastResourceProductionTime: NOW - 3_600_000
      }
    ]
  }
}

vi.mock('../store/PlayerContext', () => ({ usePlayer: () => ({ player }) }))

it('shows the whole energy, used and available', () => {
  render(
    <TranslationsProvider>
      <EnergyLabel />
    </TranslationsProvider>
  )
  expect(screen.getByText('35.000 / 56.000')).toBeInTheDocument()
  expect(screen.getByLabelText('35.000/56.000 energía para las naves')).toBeInTheDocument()
})

it('estimates the production of a planet of 1.000% with the bonus of its owner', () => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  function Resources() {
    return <>{Object.values(usePlayerResources().resources).join()}</>
  }
  render(
    <PlayerResourcesProvider>
      <Resources />
    </PlayerResourcesProvider>
  )
  // 500 + 12 per second in one hour
  expect(screen.getByText('43700')).toBeInTheDocument()
})
