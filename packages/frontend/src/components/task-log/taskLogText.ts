import { TaskLogEntryType, TaskLogUnitsType } from 'game-api-microservice/src/types/TaskLog'

import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import type { Translate } from '../../utils/translateFleetError'

export const statusColor = {
  PROCESSED: 'success',
  ERROR: 'error',
  CANCELLED: 'warning',
  PENDING: 'info'
} as const

export function getTaskTitle({ type, details }: TaskLogEntryType, translate: Translate): string {
  if (type === 'FINISH_FLEET_UNITS_TASK' && details.isReturning) {
    return translate('TASK_LOG_FLEET_RETURN')
  }
  if (details.alliance) {
    return translate(`TASK_LOG_ALLIANCE_${details.alliance.action.toUpperCase()}`)
  }
  return translate(`TASK_LOG_${type}`)
}

export function getUnitsText(units: TaskLogUnitsType[], translate: Translate): string {
  return units.map(({ unit, amount }) => `${amount} × ${translate(unit.name)}`).join(', ')
}

// A short text that says what the task is about.
export function getTaskSubject({ details }: TaskLogEntryType, translate: Translate): string {
  const { fleetType, units = [], researches = [], planet, alliance } = details

  if (fleetType) {
    return translate(fleetType)
  }
  if (units.length > 0) {
    return getUnitsText(units, translate)
  }
  if (researches.length > 0) {
    return researches.map(({ name }) => translate(name)).join(', ')
  }
  return planet ? formatCoordinatesLabel(planet.coordinates) : (alliance?.target ?? '')
}
