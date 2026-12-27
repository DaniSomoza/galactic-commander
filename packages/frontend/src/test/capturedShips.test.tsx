import { render, screen } from '@testing-library/react'

import UnitCard from '../components/unit-card/UnitCard'
import { TranslationsProvider } from '../store/TranslationContext'
import getImage from '../utils/getImage'

const name = 'SPACESHIP_PIRATE_CRUISER_NAME'
const mark = 'Nave capturada: no usa energía y no se puede volver a capturar'

function renderCard(unitName: string) {
  render(
    <TranslationsProvider>
      <UnitCard
        unit={{ name: unitName, type: 'SPACESHIP', isHero: false }}
        amount={3}
        isAvailable
      />
    </TranslationsProvider>
  )
}

it('a captured ship has the name and image of the original one, with a mark', () => {
  renderCard('CAPTURED_' + name)

  expect(screen.getByAltText('Crucero espacial Pirata (capturada)')).toBeInTheDocument()
  expect(screen.getAllByLabelText(mark).length).toBeGreaterThan(0)
  expect(getImage('CAPTURED_' + name)).toBe(getImage(name))
})

it('the other ships have no mark', () => {
  renderCard(name)

  expect(screen.getByAltText('Crucero espacial Pirata')).toBeInTheDocument()
  expect(screen.queryByLabelText(mark)).not.toBeInTheDocument()
})
