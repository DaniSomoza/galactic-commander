import { FleetTypes, IFleetUnits } from './IFleet'
import { BuildUnitsQueueType, UnitTypes } from './IUnit'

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
    unitType: UnitTypes
    amount: number
    energy?: number
    duration: number
    resourceCost: number
  }
}

export const START_FLEET_TASK_TYPE = 'START_FLEET_UNITS_TASK'
export type StartFleetTaskType = typeof START_FLEET_TASK_TYPE
export type StartFleetTaskData = {
  playerId: string
  fromPlanetId: string
  toPlanetId: string
  units: IFleetUnits[]
  resources: number
  fleetType: FleetTypes
  deposit?: number
  // only explorations
  isAutomatic?: boolean
}

export const FINISH_FLEET_TASK_TYPE = 'FINISH_FLEET_UNITS_TASK'
export type FinishFleetTaskType = typeof FINISH_FLEET_TASK_TYPE
export type FinishFleetTaskData = { fleetId: string }

export const FINISH_CONQUEST_TASK_TYPE = 'FINISH_CONQUEST_TASK'
export type FinishConquestTaskType = typeof FINISH_CONQUEST_TASK_TYPE
export type FinishConquestTaskData = { planetId: string }

export const UPDATE_RESEARCH_QUEUE = 'UPDATE_RESEARCH_QUEUE'
export const UPDATE_BUILD_UNITS_QUEUE = 'UPDATE_BUILD_UNITS_QUEUE'

// Both point to the finish task that the player saw, so a late order never cancels the next work.
export const ABANDON_PLANET_TASK_TYPE = 'ABANDON_PLANET_TASK'
export type AbandonPlanetTaskType = typeof ABANDON_PLANET_TASK_TYPE
export type AbandonPlanetTaskData = { playerId: string; planetId: string }

export const RECALL_FLEET_TASK_TYPE = 'RECALL_FLEET_TASK'
export type RecallFleetTaskType = typeof RECALL_FLEET_TASK_TYPE
export type RecallFleetTaskData = { playerId: string; fleetId: string; finishTaskId: string }

export const STOP_EXPLORATION_TASK_TYPE = 'STOP_EXPLORATION_TASK'
export type StopExplorationTaskType = typeof STOP_EXPLORATION_TASK_TYPE
export type StopExplorationTaskData = RecallFleetTaskData

// Only created by the engine, when the probe of an automatic exploration returns
export const CONTINUE_EXPLORATION_TASK_TYPE = 'CONTINUE_EXPLORATION_TASK'
export type ContinueExplorationTaskType = typeof CONTINUE_EXPLORATION_TASK_TYPE
export type ContinueExplorationTaskData = {
  playerId: string
  fromPlanetId: string
  // the next planet is searched after this one
  exploredPlanetId: string
  units: IFleetUnits[]
}

export const CANCEL_RESEARCH_TASK_TYPE = 'CANCEL_RESEARCH_TASK'
export type CancelResearchTaskType = typeof CANCEL_RESEARCH_TASK_TYPE
export type CancelResearchTaskData = { playerId: string; finishTaskId: string }

export const CANCEL_BUILD_UNITS_TASK_TYPE = 'CANCEL_BUILD_UNITS_TASK'
export type CancelBuildUnitsTaskType = typeof CANCEL_BUILD_UNITS_TASK_TYPE
export type CancelBuildUnitsTaskData = { playerId: string; planetId: string; finishTaskId: string }

export interface TaskPayloads {
  ALLIANCE_TASK: { playerId: string; command: import('./IAlliance').AllianceCommand }
  [UPDATE_RESEARCH_QUEUE]: { playerId: string; queue: string[] }
  [UPDATE_BUILD_UNITS_QUEUE]: {
    playerId: string
    planetId: string
    unitType: UnitTypes
    queue: BuildUnitsQueueType[]
  }
  [NEW_PLAYER_TASK_TYPE]: NewPlayerTaskData
  [START_RESEARCH_TASK_TYPE]: StartResearchTaskData
  [FINISH_RESEARCH_TASK_TYPE]: FinishResearchTaskData
  [START_BUILD_UNITS_TASK_TYPE]: StartBuildUnitsTaskData
  [FINISH_BUILD_UNITS_TASK_TYPE]: FinishBuildUnitsTaskData
  [CANCEL_RESEARCH_TASK_TYPE]: CancelResearchTaskData
  [CANCEL_BUILD_UNITS_TASK_TYPE]: CancelBuildUnitsTaskData
  [START_FLEET_TASK_TYPE]: StartFleetTaskData
  [FINISH_FLEET_TASK_TYPE]: FinishFleetTaskData
  [RECALL_FLEET_TASK_TYPE]: RecallFleetTaskData
  [STOP_EXPLORATION_TASK_TYPE]: StopExplorationTaskData
  [CONTINUE_EXPLORATION_TASK_TYPE]: ContinueExplorationTaskData
  [ABANDON_PLANET_TASK_TYPE]: AbandonPlanetTaskData
  [FINISH_CONQUEST_TASK_TYPE]: FinishConquestTaskData
}

export type TaskType = keyof TaskPayloads
export type TaskData<T extends TaskType> = TaskPayloads[T]

type TaskUnits = { unitName: string; amount: number }[]

// Copy of a flight when it starts. The fleet changes later (losses, or an orbit that departs again),
// so the task log of the player needs it. The engine never reads it.
export type TaskFlight = Pick<StartFleetTaskData, 'fromPlanetId' | 'toPlanetId' | 'fleetType'> &
  Pick<StartFleetTaskData, 'resources' | 'deposit' | 'isAutomatic'> & {
    units: TaskUnits
    isReturning: boolean
    isRecalled?: boolean
  }

// What a processed task achieved. The status only says if the engine could run it: a lost battle is
// a processed task. Like the flight, it is only a record for the task log.
export type TaskResult = {
  outcome?:
    | 'EXPLORED'
    | 'STATIONED'
    | 'DELIVERED'
    | 'COLONIZED'
    | 'CONQUEST_STARTED'
    | 'RETURNED'
    | 'MISSION_FAILED'
  // why the mission failed, or why the survivors could not return
  reason?: string
  battle?: 'WON' | 'LOST' | 'DRAW'
  reportId?: string
  explorationMessageId?: string
  losses?: TaskUnits
  // How the fleet ended in the battle, if it no longer exists. It is not the outcome: the mission
  // can succeed thanks to an ally. LANDED: the survivors had no ship and are on the surface.
  fate?: 'DESTROYED' | 'LANDED'
  // survivors of the battle without a place in the fleet: they are on the surface
  landed?: TaskUnits
  // What left in a departure. It can be less than the order after a battle, or without a bonus of
  // cargo, and more cargo if a whole orbit leaves.
  departed?: { units: TaskUnits; resources: number }
  loot?: number
  delivered?: number
  refund?: number
  // level of the research
  level?: number
}

type HistoryStatusItem = {
  taskStatus: TaskStatus
  updatedAt: number
}

export interface ITask<Type extends TaskType> {
  type: Type
  data: TaskData<Type>

  // Legacy tasks may not have tracing metadata.
  schemaVersion?: number
  correlationId?: string
  fromQueue?: boolean
  parentTaskId?: string | null
  // Only for the task log. Never used to authorize or to process the task.
  playerId?: string
  flight?: TaskFlight
  result?: TaskResult
  errorCode?: import('../errors/GameEngineError').GameErrorCode | null
  isCancellable: boolean
  status: TaskStatus
  executeTaskAt: number | null
  processedAt: number | null
  processingDuration: number | null
  history: HistoryStatusItem[]
  errorDetails: string | null
}
