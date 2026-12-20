import getFleetDistance from '../domain/fleets/getFleetDistance'
import getFleetDuration from '../domain/fleets/getFleetDuration'
import getMaxPlayerFleets from '../domain/fleets/getMaxPlayerFleets'
import hasFleetSlotsAvailable from '../domain/fleets/hasFleetSlotsAvailable'
import isValidExploreFleet from '../domain/fleets/isValidExploreFleet'
import isValidFleetUnits from '../domain/fleets/isValidFleetUnits'
import { PLAYER_TEST_1_PIRATE } from './mocks/playerMocks'
import { AVAILABLE_PLANET_TEST_1, PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import {
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'

const planetUnits = [
  { unit: testRaceProbeUnit, amount: 5 },
  { unit: testRaceSpaceshipUnit, amount: 2 },
  { unit: testRaceTroopUnit, amount: 10 },
  { unit: testRaceDefenseUnit, amount: 3 }
]

describe('fleet helpers', () => {
  describe('getMaxPlayerFleets', () => {
    it('returns one fleet by default', () => {
      expect(getMaxPlayerFleets({ perks: [] })).toBe(1)
    })

    it('adds the MAX_FLEETS_ALLOWED_BONUS', () => {
      const perks = [
        { bonus: { MAX_FLEETS_ALLOWED_BONUS: 3 }, sourceId: '1', sourceName: '1', type: 'Race' },
        { bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 }, sourceId: '2', sourceName: '2', type: 'Research' }
      ] as typeof PLAYER_TEST_1_PIRATE.perks

      expect(getMaxPlayerFleets({ perks })).toBe(5)
    })
  })

  describe('hasFleetSlotsAvailable', () => {
    it('checks the active fleets against the max fleets allowed', () => {
      expect(hasFleetSlotsAvailable({ perks: [] }, 0)).toBe(true)
      expect(hasFleetSlotsAvailable({ perks: [] }, 1)).toBe(false)
    })
  })

  describe('isValidFleetUnits', () => {
    it('returns true for valid fleet units', () => {
      expect(
        isValidFleetUnits(
          [
            { unitName: testRaceProbeUnit.name, amount: 5 },
            { unitName: testRaceSpaceshipUnit.name, amount: 1 },
            { unitName: testRaceTroopUnit.name, amount: 10 }
          ],
          planetUnits
        )
      ).toBe(true)
    })

    it('returns false if the fleet is empty', () => {
      expect(isValidFleetUnits([], planetUnits)).toBe(false)
    })

    it('returns false if there are not enough units in the planet', () => {
      expect(
        isValidFleetUnits([{ unitName: testRaceProbeUnit.name, amount: 6 }], planetUnits)
      ).toBe(false)
    })

    it('returns false if the unit is not present in the planet', () => {
      expect(isValidFleetUnits([{ unitName: 'INVALID_UNIT', amount: 1 }], planetUnits)).toBe(false)
    })

    it('returns false for invalid amounts', () => {
      expect(
        isValidFleetUnits([{ unitName: testRaceProbeUnit.name, amount: 0 }], planetUnits)
      ).toBe(false)
      expect(
        isValidFleetUnits([{ unitName: testRaceProbeUnit.name, amount: -1 }], planetUnits)
      ).toBe(false)
      expect(
        isValidFleetUnits([{ unitName: testRaceProbeUnit.name, amount: 1.5 }], planetUnits)
      ).toBe(false)
    })

    it('returns false for duplicated units', () => {
      expect(
        isValidFleetUnits(
          [
            { unitName: testRaceProbeUnit.name, amount: 1 },
            { unitName: testRaceProbeUnit.name, amount: 1 }
          ],
          planetUnits
        )
      ).toBe(false)
    })

    it('returns false if defenses are present', () => {
      expect(
        isValidFleetUnits(
          [
            { unitName: testRaceProbeUnit.name, amount: 1 },
            { unitName: testRaceDefenseUnit.name, amount: 1 }
          ],
          planetUnits
        )
      ).toBe(false)
    })

    it('returns false if no spaceships are present', () => {
      expect(
        isValidFleetUnits([{ unitName: testRaceTroopUnit.name, amount: 1 }], planetUnits)
      ).toBe(false)
    })
  })

  describe('isValidExploreFleet', () => {
    it('only allows a single probe', () => {
      expect(isValidExploreFleet([{ unit: testRaceProbeUnit, amount: 1 }])).toBe(true)
      expect(isValidExploreFleet([{ unit: testRaceProbeUnit, amount: 2 }])).toBe(false)
      expect(isValidExploreFleet([{ unit: testRaceProbeUnit, amount: 0 }])).toBe(false)
      expect(isValidExploreFleet([{ unit: testRaceSpaceshipUnit, amount: 1 }])).toBe(false)
      expect(
        isValidExploreFleet([
          { unit: testRaceProbeUnit, amount: 1 },
          { unit: testRaceProbeUnit, amount: 1 }
        ])
      ).toBe(false)
      expect(
        isValidExploreFleet([
          { unit: testRaceProbeUnit, amount: 1 },
          { unit: testRaceSpaceshipUnit, amount: 1 }
        ])
      ).toBe(false)
      expect(isValidExploreFleet([])).toBe(false)
    })
  })

  describe('fleet duration', () => {
    it('calculates the distance and the duration of the fleet', () => {
      expect(getFleetDistance(PRINCIPAL_PLANET_TEST_1, AVAILABLE_PLANET_TEST_1)).toBe(70_000)

      expect(
        getFleetDuration(
          PRINCIPAL_PLANET_TEST_1,
          AVAILABLE_PLANET_TEST_1,
          [{ unit: testRaceProbeUnit, amount: 1 }],
          PLAYER_TEST_1_PIRATE
        )
      ).toBe(7_000)
    })
  })
})
