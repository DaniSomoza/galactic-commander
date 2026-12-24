import { render, screen } from '@testing-library/react'
import type { ExplorationReportMessageDataType } from 'game-api-microservice/src/types/Message'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import specialPlanets from 'game-engine/src/assets/planets/specialPlanets'

import ExplorationReport from '../components/exploration-report/ExplorationReport'
import PlanetCard from '../components/planet-card/PlanetCard'
import { TranslationsProvider } from '../store/TranslationContext'
import english from '../translations/english.json'
import spanish from '../translations/spanish.json'

const images = Object.keys(import.meta.glob('/public/planets/special/*'))

it.each(specialPlanets)('$name has an image and translations', (planet) => {
  expect(images).toContain(`/public${planet.imgUrl}`)
  for (const translations of [english, spanish] as Record<string, string>[]) {
    for (const { name, description } of [planet, ...planet.units]) {
      expect(translations[name]).toBeTruthy()
      expect(translations[description]).toBeTruthy()
    }
  }
})

const [{ name, description, imgUrl }] = specialPlanets
const coordinates = { galaxy: 2, sector: 3, system: 4, planet: 5 }
const planet = { name, description, imgUrl, coordinates, isSpecial: true, resourceQuality: 100 }

it('describes the special planet in the exploration report', () => {
  const report: ExplorationReportMessageDataType = {
    fleetId: 'fleet',
    fromPlanetCoordinates: { ...coordinates, planet: 1 },
    exploredAt: 1,
    planet: {
      ...planet,
      resources: 10,
      isPrincipal: false,
      isUnderConquer: false,
      specials: [],
      owner: null
    },
    units: []
  }
  render(
    <TranslationsProvider>
      <ExplorationReport report={report} />
    </TranslationsProvider>
  )
  expect(screen.getByRole('heading', { name: /Arrakis/ })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Arrakis' })).toHaveAttribute('src', imgUrl)
  expect(screen.getByText('Planeta especial')).toBeInTheDocument()
  expect(screen.getByText(/dunas sin fin/)).toBeInTheDocument()
})

it.each([true, false])('shows the star in the galaxy only if explored (%s)', (isExplored) => {
  render(
    <TranslationsProvider>
      <PlanetCard planet={{ ...planet, isExplored } as PlanetType} />
    </TranslationsProvider>
  )
  expect(screen.queryAllByTitle('Planeta especial')).toHaveLength(isExplored ? 1 : 0)
})
