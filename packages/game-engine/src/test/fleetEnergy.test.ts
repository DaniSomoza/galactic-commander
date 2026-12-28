import pirates from '../assets/races/pirates'
import races from '../assets/races/races'
import { IPlayer } from '../domain/types/IPlayer'
import { IPlayerUnits } from '../domain/types/IPlayerUnits'
import calculateMaxEnergy from '../domain/units/calculateMaxEnergy'
import calculateMaxPlayerEnergy from '../domain/units/calculateMaxPlayerEnergy'
import isValidUnitAmount from '../domain/units/isValidUnitAmount'
import { testRaceSpaceshipUnit } from './mocks/unitMocks'

// from level 0 to 10 of the energy research
const energyByBase: Record<number, number[]> = {
  1_000: [1_000, 4_000, 10_000, 20_000, 35_000, 56_000, 84_000, 120_000, 165_000, 220_000, 286_000],
  1_100: [1_100, 4_400, 11_000, 22_000, 38_500, 61_600, 92_400, 132_000, 181_500, 242_000, 314_600],
  1_500: [1_500, 6_000, 15_000, 30_000, 52_500, 84_000, 126_000, 180_000, 247_500, 330_000, 429_000]
}

const baseEnergy: Record<string, number> = {
  GHOSTS_RACE_NAME: 1_100,
  ELDERS_RACE_NAME: 1_500
}

it.each(races)('$name has the expected energy in each level', (race) => {
  const base = baseEnergy[race.name] ?? 1_000
  const energy = energyByBase[base].map((_energy, level) => calculateMaxEnergy(race, level))

  expect(energy).toEqual(energyByBase[base])
})

// The parts of a pirate that the energy uses.
function pirateWith(level: number, energyBonus = 0) {
  return {
    race: pirates,
    planets: { colonies: [] },
    researches: { researched: [{ research: { isFleetEnergyResearch: true }, level }] },
    perks: [{ bonus: { FLEET_ENERGY_BONUS: energyBonus } }]
  } as unknown as IPlayer
}

it('adds the percentage bonuses to the energy of the research', () => {
  expect(calculateMaxPlayerEnergy(pirateWith(5))).toBe(56_000)
  expect(calculateMaxPlayerEnergy(pirateWith(5, 10))).toBeCloseTo(61_600)
})

it('builds ships up to the limit, and not one more', () => {
  const player = pirateWith(0)
  const surface = [
    { units: [{ unit: testRaceSpaceshipUnit, amount: 5 }] }
  ] as unknown as IPlayerUnits[]
  const canBuild = (amount: number) =>
    isValidUnitAmount(testRaceSpaceshipUnit, amount, player, surface, [])
  const limit = 1_000 / testRaceSpaceshipUnit.energyCost

  expect(canBuild(limit - 5)).toBe(true)
  expect(canBuild(limit - 4)).toBe(false)
})
