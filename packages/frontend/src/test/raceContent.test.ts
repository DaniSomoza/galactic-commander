import races from 'game-engine/src/assets/races/races'

import english from '../translations/english.json'
import spanish from '../translations/spanish.json'
import raceTraits from '../utils/raceTraits'

const content = races.flatMap((race) => [...race.researches, ...race.units])

it('translates the researches and units of every race to both languages', () => {
  const keys = content.flatMap(({ name, description }) => [name, description])

  expect(keys.filter((key) => !(key in english))).toEqual([])
  expect(keys.filter((key) => !(key in spanish))).toEqual([])
})

it('describes every available race in both languages', () => {
  const keys = races
    .filter((race) => race.isAvailable !== false)
    .flatMap(({ name, description, tags }) => {
      const { strengths, weaknesses } = raceTraits[name]
      const tagKeys = tags.map((tag) => `RACE_TAG_${tag.toUpperCase()}`)
      expect(strengths.length).toBeGreaterThan(0)
      expect(weaknesses.length).toBeGreaterThan(0)
      return [name, description, ...tagKeys, ...strengths, ...weaknesses]
    })

  expect(keys.filter((key) => !(key in english))).toEqual([])
  expect(keys.filter((key) => !(key in spanish))).toEqual([])
})
