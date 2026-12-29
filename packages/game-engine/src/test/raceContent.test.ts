import pirates from '../assets/races/pirates'
import races from '../assets/races/races'
import specialPlanets from '../assets/planets/specialPlanets'
import researches from '../assets/researches/researches'
import units from '../assets/units/units'
import { combatUnit } from '../domain/combat/combat'
import resolveBattle from '../domain/combat/resolveBattle'
import calculateMaxEnergy from '../domain/units/calculateMaxEnergy'
import { BonusSchema } from '../infrastructure/mongodb/models/BonusModel'

const racesWithContent = races.filter((race) => race.units.length)

type Race = (typeof races)[number]

function bestUnit(race: Race, subtype: string, maxEnergy: number) {
  return race.units
    .filter((unit) => unit.subtype === subtype && !unit.isHero && unit.energyCost <= maxEnergy)
    .sort((a, b) => b.energyCost - a.energyCost)[0]
}

// a real battle with the same energy, because the regeneration is not in the stats
function fight(pirate: Race['units'][number], other: Race['units'][number], race: Race) {
  const energy = 30 * Math.max(pirate.energyCost, other.energyCost)
  const forces = [
    { player: 'pirate', unit: pirate, bonuses: [pirates.bonus] },
    { player: 'other', unit: other, bonuses: [race.bonus] }
  ].map(({ player, unit, bonuses }) => ({
    player,
    side: player,
    source: player,
    landing: false,
    bonuses,
    units: [{ unit: combatUnit(unit), amount: Math.round(energy / unit.energyCost) }]
  }))

  return resolveBattle(forces, 7).winner
}

// the best ship of each kind for an early, mid and late energy limit
const pirateComparisons = racesWithContent
  .filter((race) => race !== pirates)
  .flatMap((race) =>
    ['STAR_FIGHTER', 'CRUISER', 'FRIGATE', 'CARRIER'].flatMap((subtype) =>
      [500, 2_000, 5_000].map((energy) => ({
        race,
        subtype,
        pirate: bestUnit(pirates, subtype, energy),
        other: bestUnit(race, subtype, energy)
      }))
    )
  )
  .filter(({ pirate, other }) => pirate && other)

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

  it.each(races)('$name starts with 25,000 resources', (race) => {
    expect(race.baseResources).toBe(25_000)
  })

  it('gives no hero the detection of invisible units', () => {
    const allUnits = [...units, ...specialPlanets.flatMap((planet) => planet.units)]
    const detectors = allUnits.filter(({ bonus }) => bonus.STEALTH_FLEETS_DETECTION_BONUS)

    expect(detectors).toEqual([])
  })

  it('has content for all the races that can be chosen', () => {
    const available = races.filter(({ isAvailable }) => isAvailable !== false)

    expect(racesWithContent).toEqual(available)
  })

  it.each(racesWithContent)('$name can explore, colonize and defend from the start', (race) => {
    const early = race.units.filter(({ requirements }) =>
      requirements.researches.every(({ level }) => level <= 4)
    )

    expect(early.some(({ subtype }) => subtype === 'PROBE')).toBe(true)
    expect(early.some(({ subtype }) => subtype === 'STAR_FIGHTER')).toBe(true)
    expect(early.some(({ type }) => type === 'TROOP')).toBe(true)
    expect(early.some(({ type }) => type === 'DEFENSE')).toBe(true)
    expect(early.some(({ stats }) => stats.troopsCapacity > 0)).toBe(true)
  })

  it.each(racesWithContent)('$name can soon carry troops and fighters', (race) => {
    const transport = race.units.find(
      ({ stats, energyCost, requirements }) =>
        stats.troopsCapacity >= 10 &&
        stats.starFighterCapacity > 0 &&
        requirements.researches.every(
          ({ research, level }) =>
            level <= 3 &&
            // the energy that it asks for is enough to build it
            (!research.isFleetEnergyResearch || calculateMaxEnergy(race, level) >= energyCost)
        )
    )

    expect(transport).toBeDefined()
  })

  it.each(racesWithContent)('$name only gets bonuses from heroes', ({ units }) => {
    for (const { isHero, isCapturable, isOrganic, type, bonus } of units) {
      expect(Object.keys(bonus).length > 0).toBe(isHero)
      expect(isCapturable).toBe(type === 'SPACESHIP' && !isHero && !isOrganic)
    }
  })

  // their energy is taken from the fleet, but it is not checked when they are built
  it.each(racesWithContent)('$name only uses energy for its ships', ({ units }) => {
    for (const { type, energyCost } of units) {
      expect(energyCost > 0).toBe(type === 'SPACESHIP')
    }
  })

  it('saves all the bonuses of the content in the database', () => {
    const bonuses = [...races, ...units, ...researches].flatMap(({ bonus }) => Object.keys(bonus))

    expect(bonuses.filter((bonus) => !(bonus in BonusSchema))).toEqual([])
  })

  it('only has airborne troops, because the ability has no effect on others', () => {
    const airborne = units.filter(({ isAirborne }) => isAirborne)

    expect(airborne.length).toBeGreaterThan(0)
    expect(airborne.every(({ type }) => type === 'TROOP')).toBe(true)
  })

  // pirates live from capturing units, so the ships of the others must be better
  it.each(pirateComparisons)('pirates have no better $subtype than $race.name', (scenario) => {
    expect(fight(scenario.pirate, scenario.other, scenario.race)).toBe('other')
  })
})
