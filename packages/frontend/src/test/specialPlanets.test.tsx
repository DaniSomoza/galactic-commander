import { render, screen } from '@testing-library/react'
import type { ExplorationReportMessageDataType } from 'game-api-microservice/src/types/Message'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import specialPlanets from 'game-engine/src/assets/planets/specialPlanets'

import ExplorationReport from '../components/exploration-report/ExplorationReport'
import PlanetCard from '../components/planet-card/PlanetCard'
import { TranslationsProvider } from '../store/TranslationContext'
import english from '../translations/english.json'
import spanish from '../translations/spanish.json'
import getImage from '../utils/getImage'

const images = Object.keys(
  import.meta.glob(['/public/*.jpeg', '/public/planets/**/*', '/public/units/specials/**/*'])
)

it.each(specialPlanets)('$name and its units have images and translations', (planet) => {
  for (const url of [planet.imgUrl, ...planet.units.map(({ name }) => getImage(name))]) {
    expect(images).toContain(`/public${url}`)
  }
  for (const translations of [english, spanish] as Record<string, string>[]) {
    for (const { name, description } of [planet, ...planet.units]) {
      expect(translations[name]).toBeTruthy()
      expect(translations[description]).toBeTruthy()
    }
  }
})

const [{ name, description, imgUrl, resourceQuality }] = specialPlanets
const coordinates = { galaxy: 2, sector: 3, system: 4, planet: 5 }
const planet = { name, description, imgUrl, coordinates, isSpecial: true, resourceQuality }

it('describes the special planet in the exploration report', () => {
  const report: ExplorationReportMessageDataType = {
    fleetId: 'fleet',
    fromPlanetCoordinates: { ...coordinates, planet: 1 },
    exploredAt: 1,
    planet: {
      ...planet,
      resourceQuality: 1_000,
      resources: 36_000,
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
  expect(screen.getByText('1000%')).toBeInTheDocument()
  expect(screen.getByText('36.000')).toBeInTheDocument()
})

it.each([true, false])('shows the star in the galaxy only if explored (%s)', (isExplored) => {
  render(
    <TranslationsProvider>
      <PlanetCard planet={{ ...planet, isExplored } as PlanetType} />
    </TranslationsProvider>
  )
  expect(screen.queryAllByTitle('Planeta especial')).toHaveLength(isExplored ? 1 : 0)
  expect(screen.queryAllByText('1000%')).toHaveLength(isExplored ? 1 : 0)
  expect(screen.queryAllByText('Arrakis')).toHaveLength(isExplored ? 1 : 0)
  expect(screen.queryAllByText('??????')).toHaveLength(isExplored ? 0 : 1)
})
