// errors thrown while a fleet task is processed (also used by the frontend to translate them)
const FLEET_ERRORS = {
  COLONIZATION_REQUIRES_TROOPS: 'colonization requires at least one troop',
  CONQUEST_NO_FORCES: 'your side has no units left on the planet',
  CONQUEST_FRIENDLY_PLANET: 'planet already controlled by your side',
  CONQUEST_ALREADY_ACTIVE: 'your side is already conquering this planet',
  PRINCIPAL_PLANET: 'principal planets cannot be conquered',
  PLANET_OCCUPIED: 'planet already colonized',
  NO_PLANET_SLOTS: 'no planet slots available',
  RETURN_STRANDED: 'return unavailable, survivors landed at destination',
  FLEET_NOT_RECALLABLE: 'the fleet cannot be recalled',
  EXPLORATION_NOT_AUTOMATIC: 'the exploration is not automatic',
  NO_PLANETS_TO_EXPLORE: 'no unexplored planets left on the way',
  INVALID_FLEET_DURATION: 'invalid fleet duration',
  INVALID_FLEET_SPEED: 'invalid fleet speed',
  UNEXPLORED_DESTINATION: 'unexplored destination',
  INVALID_PLAYER: 'invalid player',
  INVALID_FROM_PLANET: 'invalid from planet',
  INVALID_TO_PLANET: 'invalid to planet',
  INVALID_PLANET: 'invalid planet',
  NO_FLEET_SLOTS_AVAILABLE: 'invalid amount of active fleets',
  INVALID_UNITS_IN_THE_PLANET: 'invalid units in the planet',
  INVALID_EXPLORE_FLEET_UNITS: 'invalid explore fleet units',
  INVALID_EXPLORE_FLEET_RESOURCES: 'invalid explore fleet resources',
  INVALID_AMOUNT_OF_STAR_FIGHTERS: 'insufficient fighter capacity',
  INVALID_AMOUNT_OF_TROOPS: 'invalid amount of troops in the fleet',
  INVALID_RESOURCES: 'invalid resources',
  INVALID_FLEET_RESOURCES_CAPACITY: 'invalid fleet resources capacity'
} as const

export type FleetErrorType = (typeof FLEET_ERRORS)[keyof typeof FLEET_ERRORS]

export default FLEET_ERRORS
