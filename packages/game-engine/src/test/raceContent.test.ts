import races from '../assets/races/races'
import researches from '../assets/researches/researches'
import units from '../assets/units/units'

const racesWithContent = races.filter((race) => race.units.length)

describe('content of the races', () => {
  it('never repeats the name of a unit or research', () => {
    const names = [...units, ...researches].map(({ name }) => name)

    expect(new Set(names).size).toBe(names.length)
  })

  it.each(racesWithContent)('$name has valid researches and units', (race) => {
    const energy = race.researches.filter((research) => research.isFleetEnergyResearch)
    const population = race.researches.filter((research) => research.isTroopsPopulationResearch)

    // the engine expects one research of each kind
    expect([energy.length, population.length]).toEqual([1, 1])
    // the migrations link the content using the race name
    expect(researches.filter(({ raceName }) => raceName === race.name)).toEqual(race.researches)
    expect(units.filter(({ raceName }) => raceName === race.name)).toEqual(race.units)
  })

  it.each(racesWithContent)('$name can reach the requirements of all its units', (race) => {
    for (const unit of race.units) {
      for (const { research, level } of unit.requirements.researches) {
        expect(race.researches).toContain(research)
        expect(level).toBeGreaterThan(0)
      }
    }
  })
})
