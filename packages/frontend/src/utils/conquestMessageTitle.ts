import { ConquestMessageDataType } from 'game-api-microservice/src/types/Message'

import formatCoordinatesLabel from './formatPlanetCoordinates'

const TITLES = {
  STARTED: 'CONQUEST_STARTED_TITLE',
  SUCCEEDED: 'CONQUEST_SUCCEEDED_TITLE',
  FAILED: 'CONQUEST_FAILED_TITLE'
}

export default function conquestMessageTitle(
  { status, coordinates }: ConquestMessageDataType,
  translate: (tag: string, ...args: (string | number)[]) => string
) {
  return translate(TITLES[status], formatCoordinatesLabel(coordinates))
}
