import fleet from './fleetErrors'
import build from './buildUnitsErrors'
import research from './researchErrors'

export const gameErrors = {
  ...fleet,
  ...build,
  ...research,
  NO_HOME_PLANET: 'no principal planet available',
  INVALID_RACE: 'invalid race',
  PLAYER_ALREADY_CREATED: 'player already created',
  INVALID_ACTIVE_BUILD: 'invalid active build',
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
