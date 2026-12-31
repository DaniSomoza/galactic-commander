import processAlliance from './processAlliance'
import { updateResearchQueue, updateBuildUnitsQueue } from './updateQueues'
import abandonPlanet from './abandonPlanet'
import recallFleet from './recallFleet'
import stopExploration from './stopExploration'
import { continueExploration, continueExplorationError } from './continueExploration'
import { cancelResearch, cancelBuildUnits } from './cancelWork'
import GameEngineError from '../../domain/errors/GameEngineError'

import { ITaskTypeDocument, ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import processCreateNewPlayerTask from './processCreateNewPlayerTask'
import processFinishResearchTask from './processFinishResearchTask'
import processStartResearchTask from './processStartResearchTask'
import {
  TaskType,
  UPDATE_RESEARCH_QUEUE,
  UPDATE_BUILD_UNITS_QUEUE,
  NEW_PLAYER_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  CANCEL_RESEARCH_TASK_TYPE,
  CANCEL_BUILD_UNITS_TASK_TYPE,
  START_FLEET_TASK_TYPE,
  FINISH_FLEET_TASK_TYPE,
  RECALL_FLEET_TASK_TYPE,
  STOP_EXPLORATION_TASK_TYPE,
  CONTINUE_EXPLORATION_TASK_TYPE,
  ABANDON_PLANET_TASK_TYPE,
  FINISH_CONQUEST_TASK_TYPE,
  FinishConquestTaskType,
  FinishFleetTaskType
} from '../../domain/types/ITask'
import processStartBuildUnitsTask from './processStartBuildUnitsTask'
import processFinishBuildUnitsTask from './processFinishBuildUnitsTask'
import processStartFleetTask from './processStartFleetTask'
import processStartFleetTaskError from './processStartFleetTaskError'
import processStartResearchTaskError from './processStartResearchTaskError'
import processStartBuildUnitsTaskError from './processStartBuildUnitsTaskError'

export type TaskHandler<Type extends TaskType> = (
  task: ITaskTypeDocument<Type>,
  second: number
) => Promise<ITaskDocument[]>

// optional handler executed when a task fails (example: notify the player). The changes of the
// failed task were rolled back: it runs in a new transaction together with the ERROR status.
// The batch has the tasks of this second. It returns the queue items that it also rejected.
export type TaskErrorHandler<Type extends TaskType> = (
  task: ITaskTypeDocument<Type>,
  error: GameEngineError,
  second: number,
  batch: ITaskDocument[]
) => Promise<ITaskDocument[] | void>

// These tasks can share a battle, so processArrivals settles them together.
export type ArrivalPhaseTaskType = FinishFleetTaskType | FinishConquestTaskType

type TaskHandlerType = {
  [Type in TaskType]: {
    handler: TaskHandler<Type> | (Type extends ArrivalPhaseTaskType ? undefined : never)
    onError?: TaskErrorHandler<Type>
    usesCatalog?: boolean
    priority: number
  }
}

// Fleet arrivals and conquest expiries share a transaction. Other handlers run one task at a time.
export const TASK_HANDLER: TaskHandlerType = {
  ALLIANCE_TASK: { handler: processAlliance, priority: 55 },
  // Apply edits before a finish can consume the waiting list in this second.
  [UPDATE_RESEARCH_QUEUE]: { handler: updateResearchQueue, usesCatalog: true, priority: 15 },
  [UPDATE_BUILD_UNITS_QUEUE]: { handler: updateBuildUnitsQueue, usesCatalog: true, priority: 35 },
  // Work that finishes in this second cannot be cancelled. The next of the queue can start in it.
  [CANCEL_RESEARCH_TASK_TYPE]: { handler: cancelResearch, usesCatalog: true, priority: 25 },
  [CANCEL_BUILD_UNITS_TASK_TYPE]: { handler: cancelBuildUnits, usesCatalog: true, priority: 45 },
  [NEW_PLAYER_TASK_TYPE]: {
    handler: processCreateNewPlayerTask,
    priority: 10
  },
  [FINISH_RESEARCH_TASK_TYPE]: {
    handler: processFinishResearchTask,
    usesCatalog: true,
    priority: 20
  },
  [START_RESEARCH_TASK_TYPE]: {
    handler: processStartResearchTask,
    onError: processStartResearchTaskError,
    usesCatalog: true,
    priority: 30
  },
  [START_BUILD_UNITS_TASK_TYPE]: {
    handler: processStartBuildUnitsTask,
    onError: processStartBuildUnitsTaskError,
    usesCatalog: true,
    priority: 50
  },
  [FINISH_BUILD_UNITS_TASK_TYPE]: {
    handler: processFinishBuildUnitsTask,
    usesCatalog: true,
    priority: 40
  },
  // Before the arrivals: a probe that returns in this second does not leave again.
  [STOP_EXPLORATION_TASK_TYPE]: { handler: stopExploration, priority: 57 },
  [FINISH_FLEET_TASK_TYPE]: {
    handler: undefined, // The entire phase runs in processArrivals.
    priority: 60
  },
  [FINISH_CONQUEST_TASK_TYPE]: {
    handler: undefined, // Settled with the fleet arrivals.
    priority: 60
  },
  // A fleet that arrives in this second cannot be recalled.
  [RECALL_FLEET_TASK_TYPE]: { handler: recallFleet, priority: 65 },
  [START_FLEET_TASK_TYPE]: {
    handler: processStartFleetTask,
    onError: processStartFleetTaskError,
    priority: 70
  },
  // The departures ordered by the player go first and can take the last slot or probe.
  [CONTINUE_EXPLORATION_TASK_TYPE]: {
    handler: continueExploration,
    onError: continueExplorationError,
    priority: 75
  },
  // After the battles of the second, and after the fleets that leave the planet with its stock.
  [ABANDON_PLANET_TASK_TYPE]: { handler: abandonPlanet, priority: 80 }
}

export const taskOrder = (Object.keys(TASK_HANDLER) as TaskType[]).sort(
  (a, b) => TASK_HANDLER[a].priority - TASK_HANDLER[b].priority
)
