import calculateBuildDuration from '../domain/units/calculateBuildDuration'
import { UnitTypes } from '../domain/types/IUnit'

const perks = [
  { bonus: { TROOPS_TRAINING_BONUS: 100 } },
  { bonus: { FLEET_BUILDING_BONUS: 25 } },
  { bonus: { DEFENSES_BUILDING_BONUS: 60 } }
]

const cases: [UnitTypes, number][] = [
  ['TROOP', 15_000],
  ['SPACESHIP', 24_000],
  ['DEFENSE', 18_750]
]

it.each(cases)('builds a %s with only the bonus of its type', (type, duration) => {
  const unit = { type, buildBaseTime: 10_000 }

  expect(calculateBuildDuration(unit, 3, [])).toBe(30_000)
  expect(calculateBuildDuration(unit, 3, perks)).toBe(duration)
})
