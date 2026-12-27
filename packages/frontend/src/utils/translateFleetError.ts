import type { FleetErrorMessageDataType } from 'game-api-microservice/src/types/Message'
import formatCoordinatesLabel from './formatPlanetCoordinates'
import FLEET_ERRORS from 'game-engine/src/domain/errors/fleetErrors'

export type Translate = (tag: string, ...args: (string | number)[]) => string

export const FLEET_ERROR_TRANSLATIONS: Record<string, string> = {
  [FLEET_ERRORS.RETURN_STRANDED]: 'FLEET_ERROR_RETURN_STRANDED',
  [FLEET_ERRORS.NO_PLANETS_TO_EXPLORE]: 'FLEET_ERROR_NO_PLANETS_TO_EXPLORE',
  [FLEET_ERRORS.INVALID_FLEET_SPEED]: 'FLEET_ERROR_INVALID_FLEET_SPEED',
  [FLEET_ERRORS.INVALID_FLEET_DURATION]: 'FLEET_ERROR_INVALID_FLEET_DURATION',
  [FLEET_ERRORS.UNEXPLORED_DESTINATION]: 'DEPLOY_EXPLORE_FIRST',
  [FLEET_ERRORS.COLONIZATION_REQUIRES_TROOPS]: 'COLONIZE_TROOPS',
  [FLEET_ERRORS.CONQUEST_NO_FORCES]: 'CONQUEST_FAILURE_NO_FORCES',
  [FLEET_ERRORS.CONQUEST_FRIENDLY_PLANET]: 'CONQUEST_FRIENDLY',
  [FLEET_ERRORS.CONQUEST_ALREADY_ACTIVE]: 'CONQUEST_ACTIVE',
  [FLEET_ERRORS.PRINCIPAL_PLANET]: 'CONQUEST_PRINCIPAL',
  [FLEET_ERRORS.PLANET_OCCUPIED]: 'COLONIZE_OCCUPIED',
  [FLEET_ERRORS.NO_PLANET_SLOTS]: 'COLONIZE_FULL',
  [FLEET_ERRORS.INVALID_PLAYER]: 'FLEET_ERROR_INVALID_PLAYER',
  [FLEET_ERRORS.INVALID_FROM_PLANET]: 'FLEET_ERROR_INVALID_FROM_PLANET',
  [FLEET_ERRORS.INVALID_TO_PLANET]: 'FLEET_ERROR_INVALID_TO_PLANET',
  [FLEET_ERRORS.INVALID_PLANET]: 'FLEET_ERROR_INVALID_PLANET',
  [FLEET_ERRORS.NO_FLEET_SLOTS_AVAILABLE]: 'FLEET_ERROR_NO_FLEET_SLOTS_AVAILABLE',
  [FLEET_ERRORS.INVALID_UNITS_IN_THE_PLANET]: 'FLEET_ERROR_INVALID_UNITS_IN_THE_PLANET',
  [FLEET_ERRORS.INVALID_EXPLORE_FLEET_UNITS]: 'FLEET_ERROR_INVALID_EXPLORE_FLEET_UNITS',
  [FLEET_ERRORS.INVALID_EXPLORE_FLEET_RESOURCES]: 'FLEET_ERROR_INVALID_EXPLORE_FLEET_RESOURCES',
  [FLEET_ERRORS.INVALID_AMOUNT_OF_STAR_FIGHTERS]: 'FLEET_ERROR_INVALID_AMOUNT_OF_STAR_FIGHTERS',
  [FLEET_ERRORS.INVALID_AMOUNT_OF_TROOPS]: 'FLEET_ERROR_INVALID_AMOUNT_OF_TROOPS',
  [FLEET_ERRORS.INVALID_RESOURCES]: 'FLEET_ERROR_INVALID_RESOURCES',
  [FLEET_ERRORS.INVALID_FLEET_RESOURCES_CAPACITY]: 'FLEET_ERROR_INVALID_FLEET_RESOURCES_CAPACITY'
}

// translates the fleet errors returned by the game engine (unknown errors are returned as they are)
function translateFleetError(errorDetails: string, translate: Translate): string {
  const translationKey = FLEET_ERROR_TRANSLATIONS[errorDetails]

  return translationKey ? translate(translationKey) : errorDetails
}

export default translateFleetError

export function fleetErrorTitle(
  { fleetType, errorDetails, toPlanetCoordinates, isAutomatic }: FleetErrorMessageDataType,
  translate: Translate,
  inbox = false
) {
  const destination = toPlanetCoordinates ? formatCoordinatesLabel(toPlanetCoordinates) : '?'
  if (errorDetails === FLEET_ERRORS.RETURN_STRANDED) {
    return translate('FLEET_RETURN_STRANDED_TITLE', destination)
  }
  if (errorDetails === FLEET_ERRORS.NO_PLANETS_TO_EXPLORE) {
    return translate('AUTOMATIC_EXPLORATION_FINISHED', destination)
  }
  if (isAutomatic) {
    return translate('AUTOMATIC_EXPLORATION_STOPPED', destination)
  }
  if (fleetType === 'COLONIZE_FLEET_TYPE') {
    return translate('COLONIZE_FAILED', destination)
  }
  if (fleetType === 'CONQUEST_FLEET_TYPE') {
    return translate('CONQUEST_NOT_STARTED', destination)
  }
  return inbox
    ? translate('FLEET_ERROR_INBOX_TITLE', destination)
    : translate('FLEET_ERROR_MESSAGE_TITLE', translate(fleetType), destination)
}
