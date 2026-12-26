import english from '../translations/english.json'
import spanish from '../translations/spanish.json'

const sources = import.meta.glob<string>(
  ['../components/**/*.{ts,tsx}', '../pages/**/*.{ts,tsx}', '../utils/**/*.ts', '../hooks/**/*.ts'],
  { query: '?raw', import: 'default', eager: true }
)

it('has the same texts in both languages', () => {
  expect(Object.keys(english).sort()).toEqual(Object.keys(spanish).sort())
})

it('translates every text of the interface', () => {
  // keys built at runtime ('SIM_' + key) are not checked
  expect(Object.keys(sources).length).toBeGreaterThan(50)
  const keys = Object.values(sources).flatMap((source) =>
    [...source.matchAll(/\b(?:translate|t)\(\s*'([A-Z][A-Z0-9_]*[A-Z0-9])'/g)].map(([, key]) => key)
  )
  expect([...new Set(keys)].filter((key) => !(key in spanish))).toEqual([])
})
