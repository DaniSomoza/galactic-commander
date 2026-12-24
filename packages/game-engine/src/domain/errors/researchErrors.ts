// errors thrown while a research task is processed
const RESEARCH_ERRORS = {
  INVALID_RESEARCH_DURATION: 'invalid research duration',
  INVALID_PLAYER: 'invalid player',
  PLAYER_ALREADY_RESEARCHING: 'player already researching',
  INVALID_RESEARCH: 'invalid research',
  INVALID_ACTIVE_RESEARCH: 'invalid active research',
  NO_RESOURCES_AVAILABLE: 'no resources available'
} as const

export default RESEARCH_ERRORS
