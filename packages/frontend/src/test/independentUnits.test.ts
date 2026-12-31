import independentUnits from 'game-engine/src/assets/units/independent/independentUnits'

import english from '../translations/english.json'
import spanish from '../translations/spanish.json'
import getImage from '../utils/getImage'

it.each(independentUnits)('$name has translations and an image', ({ name, description }) => {
  for (const translations of [english, spanish] as Record<string, string>[]) {
    expect(translations[name]).toBeTruthy()
    expect(translations[description]).toBeTruthy()
  }
  expect(getImage(name)).not.toBe('/placeholder.jpeg')
})
