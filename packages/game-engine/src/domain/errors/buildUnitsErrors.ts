// errors thrown while a start build units task is processed
const BUILD_UNITS_ERRORS = {
  INVALID_BUILD_DURATION: 'invalid build duration',
  INVALID_PLAYER: 'invalid player',
  INVALID_PLANET_OWNER: 'invalid planet owner',
  INVALID_UNIT: 'invalid unit',
  ALREADY_BUILDING_TROOPS: 'player already building troops in this planet',
  ALREADY_BUILDING_SPACESHIPS: 'player already building spaceships in this planet',
  ALREADY_BUILDING_DEFENSES: 'player already building defenses in this planet',
  UNIT_NOT_AVAILABLE: 'unit not available for this player',
  INVALID_UNIT_AMOUNT: 'invalid unit amount',
  HERO_ALREADY_BUILD: 'invalid unit, hero already build',
  NO_RESOURCES_AVAILABLE: 'no resources available'
} as const

export default BUILD_UNITS_ERRORS
