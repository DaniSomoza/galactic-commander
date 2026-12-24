import fleet from './fleetErrors'
import build from './buildUnitsErrors'
import research from './researchErrors'

export const gameErrors = {
  ALLIANCE_MEMBER: 'Already in an alliance',
  ALLIANCE_NAME: 'Alliance name taken',
  ALLIANCE_DENIED: 'Alliance permission denied',
  ALLIANCE_TARGET: 'Invalid player for this action',
  ALLIANCE_INVITE: 'Invitation unavailable or expired',
  ALLIANCE_DUPLICATE: 'Invitation already active',
  ALLIANCE_FOUNDER: 'Founder must be the last member',
  ...fleet,
  ...build,
  ...research,
  NO_HOME_PLANET: 'no principal planet available',
  INVALID_RACE: 'invalid race',
  PLAYER_ALREADY_CREATED: 'player already created',
  INVALID_ACTIVE_BUILD: 'invalid active build',
  PRINCIPAL_PLANET_ABANDONED: 'principal planets cannot be abandoned',
  INVALID_CONQUEST: 'invalid conquest',
  INVALID_FLEET: 'invalid fleet',
  INVALID_FLEET_UNIT: 'invalid fleet unit',
  INVALID_TASK: 'invalid task data',
  UNSUPPORTED_TASK_VERSION: 'unsupported task version',
  UNKNOWN_TASK: 'unknown task type'
} as const

export type GameErrorCode = keyof typeof gameErrors

export default class GameEngineError extends Error {
  constructor(
    readonly code: GameErrorCode,
    readonly details?: object
  ) {
    super(gameErrors[code])
    this.name = 'GameEngineError'
  }
}
