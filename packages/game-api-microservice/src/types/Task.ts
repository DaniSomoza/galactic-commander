import type { TaskPayloads } from 'game-engine/dist/domain/types/ITask'
import { FleetTypes } from './Fleets'
import { UnitType, UnitTypes } from './Unit'

export const PENDING_TASK_STATUS = 'PENDING'
export const PROCESSED_TASK_STATUS = 'PROCESSED'
export const ERROR_TASK_STATUS = 'ERROR'
export const CANCELLED_TASK_STATUS = 'CANCELLED'

export type TaskStatus =
  | typeof PENDING_TASK_STATUS
  | typeof PROCESSED_TASK_STATUS
  | typeof ERROR_TASK_STATUS
  | typeof CANCELLED_TASK_STATUS

export const NEW_PLAYER_TASK_TYPE = 'NEW_PLAYER_TASK'
export type NewPlayerTaskType = typeof NEW_PLAYER_TASK_TYPE
export type NewPlayerTaskData = {
  username: string
  email: string
  raceId: string
}

export const START_RESEARCH_TASK_TYPE = 'START_RESEARCH_TASK'
export type StartResearchTaskType = typeof START_RESEARCH_TASK_TYPE
export type StartResearchTaskData = {
  playerId: string
  researchId: string
}

export const FINISH_RESEARCH_TASK_TYPE = 'FINISH_RESEARCH_TASK'
export type FinishResearchTaskType = typeof FINISH_RESEARCH_TASK_TYPE
export type FinishResearchTaskData = {
  playerId: string
  researchId: string
  researchDuration: number
  researchResourceCost: number
}

export const START_BUILD_UNITS_TASK_TYPE = 'START_BUILD_UNITS_TASK_TYPE'
export type StartBuildUnitsTaskType = typeof START_BUILD_UNITS_TASK_TYPE
export type StartBuildUnitsTaskData = {
  playerId: string
  planetId: string
  build: {
    unitId: string
    amount: number
  }
}

export const FINISH_BUILD_UNITS_TASK_TYPE = 'FINISH_BUILD_UNITS_TASK'
export type FinishBuildUnitsTaskType = typeof FINISH_BUILD_UNITS_TASK_TYPE
export type FinishBuildUnitsTaskData = {
  playerId: string
  planetId: string
  build: {
    unitId: string
    amount: number
    unitType: UnitTypes
    duration: number
    resourceCost: number
    energy?: number
  }
}

export const START_FLEET_TASK_TYPE = 'START_FLEET_UNITS_TASK'
export type StartFleetTaskType = typeof START_FLEET_TASK_TYPE
// The order can name a unit that the player has not discovered: never its stats, cost or bonus
type OrderUnits = { unit: Pick<UnitType, 'name'>; amount: number }[]

export type StartFleetTaskData = {
  playerId: string
  fromPlanetId: string
  toPlanetId: string
  units: OrderUnits
  resources: number
  fleetType: FleetTypes
  deposit?: number
  isAutomatic?: boolean
}

export const FINISH_FLEET_TASK_TYPE = 'FINISH_FLEET_UNITS_TASK'
export type FinishFleetTaskType = typeof FINISH_FLEET_TASK_TYPE
export type FinishFleetTaskData = { fleetId: string }

export const FINISH_CONQUEST_TASK_TYPE = 'FINISH_CONQUEST_TASK'
export type FinishConquestTaskType = typeof FINISH_CONQUEST_TASK_TYPE

export type CancelResearchTaskType = 'CANCEL_RESEARCH_TASK'
export type CancelBuildUnitsTaskType = 'CANCEL_BUILD_UNITS_TASK'
export type RecallFleetTaskType = 'RECALL_FLEET_TASK'
export type StopExplorationTaskType = 'STOP_EXPLORATION_TASK'
type CancelTask =
  CancelResearchTaskType | CancelBuildUnitsTaskType | RecallFleetTaskType | StopExplorationTaskType
export type AbandonPlanetTaskType = 'ABANDON_PLANET_TASK'
export type ContinueExplorationTaskType = 'CONTINUE_EXPLORATION_TASK'
type QueueTask = 'UPDATE_RESEARCH_QUEUE' | 'UPDATE_BUILD_UNITS_QUEUE'
export type TaskTypesTypes =
  | 'ALLIANCE_TASK'
  | QueueTask
  | CancelTask
  | AbandonPlanetTaskType
  | NewPlayerTaskType
  | StartResearchTaskType
  | FinishResearchTaskType
  | StartBuildUnitsTaskType
  | FinishBuildUnitsTaskType
  | StartFleetTaskType
  | FinishFleetTaskType
  | FinishConquestTaskType
  | ContinueExplorationTaskType

export type TaskData<T extends TaskTypesTypes> = T extends 'ALLIANCE_TASK'
  ? { action: string }
  : T extends QueueTask | CancelTask | AbandonPlanetTaskType
    ? TaskPayloads[T]
    : T extends ContinueExplorationTaskType
      ? Omit<TaskPayloads[T], 'units'> & { units: OrderUnits }
      : T extends NewPlayerTaskType
        ? NewPlayerTaskData
        : T extends StartResearchTaskType
          ? StartResearchTaskData
          : T extends FinishResearchTaskType
            ? FinishResearchTaskData
            : T extends StartBuildUnitsTaskType
              ? StartBuildUnitsTaskData
              : T extends FinishBuildUnitsTaskType
                ? FinishBuildUnitsTaskData
                : T extends StartFleetTaskType
                  ? StartFleetTaskData
                  : T extends FinishFleetTaskType
                    ? FinishFleetTaskData
                    : T extends FinishConquestTaskType
                      ? TaskPayloads[T]
                      : never

export type HistoryStatusItemType = {
  taskStatus: TaskStatus
  updatedAt: number
}

export type HistoryTaskType = HistoryStatusItemType[]

export type TaskType<T extends TaskTypesTypes> = {
  taskId: string
  type: TaskTypesTypes
  data: TaskData<T>

  isCancellable: boolean
  status: TaskStatus
  executeTaskAt: number | null
  processedAt: number | null
  processingDuration: number | null
  history: HistoryTaskType
  errorCode?: string | null
  errorDetails: string | null
}

export type getTaskResponseType = { task: TaskType<TaskTypesTypes> }
