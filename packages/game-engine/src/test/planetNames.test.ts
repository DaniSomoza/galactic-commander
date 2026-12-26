import specialPlanets from '../assets/planets/specialPlanets'
import generatePlanetNames, { PLANET_NAMES } from '../domain/planets/generatePlanetNames'
import generatePlanets from '../domain/planets/generatePlanets'

describe('the names of the planets', () => {
  it('gives a different and readable name to every planet of the universe', () => {
    const names = generatePlanets().map(({ name }) => name)
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) {
      expect(name).toMatch(/^[A-Z][a-z]{2,15}$/)
    }
  })

  it('never uses the name of a special planet', () => {
    const special = new Set(specialPlanets.map(({ name }) => name))
    const keys = PLANET_NAMES.map((name) => `PLANET_${name.toUpperCase()}_NAME`)
    expect(keys.filter((key) => special.has(key))).toEqual([])
  })

  it('can use all the names, but not more', () => {
    expect(generatePlanetNames(PLANET_NAMES.length).sort()).toEqual([...PLANET_NAMES].sort())
    expect(() => generatePlanetNames(PLANET_NAMES.length + 1)).toThrow('planet names')
  })
})
