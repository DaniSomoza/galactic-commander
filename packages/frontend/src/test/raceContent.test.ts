import races from 'game-engine/src/assets/races/races'

import english from '../translations/english.json'
import spanish from '../translations/spanish.json'

const content = races.flatMap((race) => [...race.researches, ...race.units])

it('translates the researches and units of every race to both languages', () => {
  const keys = content.flatMap(({ name, description }) => [name, description])

  expect(keys.filter((key) => !(key in english))).toEqual([])
  expect(keys.filter((key) => !(key in spanish))).toEqual([])
})
