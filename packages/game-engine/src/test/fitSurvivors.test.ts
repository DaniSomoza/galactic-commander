import fitSurvivors from '../domain/fleets/fitSurvivors'
import { testRaceTroopUnit, testRaceSpaceshipUnit, testRaceProbeUnit } from './mocks/unitMocks'
import getFleetDuration from '../domain/fleets/getFleetDuration'
import { PRINCIPAL_PLANET_TEST_1, AVAILABLE_PLANET_TEST_1 } from './mocks/planetMocks'

test('post-battle loading leaves excess passengers and cargo behind', () => {
  const carrier = {
    ...testRaceSpaceshipUnit,
    stats: { ...testRaceSpaceshipUnit.stats, starFighterCapacity: 2 }
  }
  const fighter = { ...testRaceProbeUnit, subtype: 'STAR_FIGHTER' as const }
  const units = [
    { unit: carrier, amount: 2 },
    { unit: testRaceTroopUnit, amount: 15 },
    { unit: fighter, amount: 5 }
  ]
  const order = fitSurvivors(
    { units, resources: 1500 },
    [{ unit: carrier, amount: 1 }, ...units.slice(1)],
    1500,
    []
  )
  expect(order.resources).toBe(1000)
  expect(order.dropped).toBe(500)
  expect(order.excess).toEqual([
    { unit: testRaceTroopUnit, amount: 5 },
    { unit: fighter, amount: 2 }
  ])
  expect(order.units.map((u) => u.amount)).toEqual([1, 10, 3])
  expect(units.map((u) => u.amount)).toEqual([2, 15, 5])
})
test('even an extremely fast fleet arrives in a later second', () => {
  const unit = { ...testRaceSpaceshipUnit, stats: { ...testRaceSpaceshipUnit.stats, speed: 1e6 } }
  expect(
    getFleetDuration(PRINCIPAL_PLANET_TEST_1, AVAILABLE_PLANET_TEST_1, [{ unit, amount: 1 }], {
      perks: []
    })
  ).toBe(1000)
})
