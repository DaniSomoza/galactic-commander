import { Document } from 'mongoose'

import { ITaskTypeDocument } from '../../models/TaskModel'
import processCreateNewPlayerTask from './processCreateNewPlayerTask'
import processFinishResearchTask from './processFinishResearchTask'
import processStartResearchTask from './processStartResearchTask'
import {
  TaskType,
  NEW_PLAYER_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  START_FLEET_TASK_TYPE,
  FINISH_FLEET_TASK_TYPE
} from '../../types/ITask'
import processStartBuildUnitsTask from './processStartBuildUnitsTask'
import processFinishBuildUnitsTask from './processFinishBuildUnitsTask'
import processStartFleetTask from './processStartFleetTask'
import processFinishFleetTask from './processFinishFleetTask'
import processStartFleetTaskError from './processStartFleetTaskError'
import processStartResearchTaskError from './processStartResearchTaskError'
import processStartBuildUnitsTaskError from './processStartBuildUnitsTaskError'

type taskPriority = {
  [Type in TaskType]: number
}

const TASK_PRIORITY: taskPriority = {
  [NEW_PLAYER_TASK_TYPE]: 1,
  // [CREATE_ALLIANCE_TASK_TYPE]: XXX,
  // [JOIN_ALLIANCE_TASK_TYPE]: XXX,
  // [LEAVE_ALLIANCE_TASK_TYPE]: XXX,
  // [RESTORE_SPECIAL_TASK_TYPE]: 2,
  // [ACTIVATE_SPECIAL_TASK_TYPE]: 3,
  [FINISH_RESEARCH_TASK_TYPE]: 2,
  [START_RESEARCH_TASK_TYPE]: 3,
  [FINISH_BUILD_UNITS_TASK_TYPE]: 4,
  [START_BUILD_UNITS_TASK_TYPE]: 5,
  [FINISH_FLEET_TASK_TYPE]: 6, // <== TODO: Process all battles here!!
  [START_FLEET_TASK_TYPE]: 7
}

// fleet types priority (finish)
// {
//  [FINISH_COLONIZATION_FLEET_TASK_TYPE]: 1,
//  [FINISH_DEPLOYMENT_FLEET_TASK_TYPE]: 1,
//  [FINISH_TRANSPORT_FLEET_TASK_TYPE]: 1, // transport resource or troops to a planet
//  [FINISH_COLLECT_RESOURCES_FLEET_TASK_TYPE]: 1,
//  [FINISH_AUTOMATED_SCOUT_FLEET_TASK_TYPE]: 1,
//  [FINISH_SCOUT_FLEET_TASK_TYPE]: 1,
//  [FINISH_CONQUER_FLEET_TASK_TYPE]: 1, // ships arrive to the target planet
//  [FINISH_RESOLVE_CONQUER_FLEET_TASK_TYPE]: 1, // resolve the conquest after 24 hours
//  [FINISH_PIRATE_FLEET_TASK_TYPE]: 1,
//  [FINISH_ATTACK_FLEET_TASK_TYPE]: 1,
//  [FINISH_COUNTERATTACK_FLEET_TASK_TYPE]: 1, // 1 min duration
//  [FINISH_EXPEDITION_FLEET_TASK_TYPE]: 1,
//  [BATTLES] ===> After this, resolve COLLECT_RESOURCES, RESOLVE_CONQUER OR DELETE FINISH_RESOLVE_CONQUER_FLEET_TASK_TYPE if no units left in the planet
// }

// fleet types priority (start)
// {
// TODO: ONLY A SINGLE START_FLEET_TASK_TYPE
//  [START_COLONIZATION_FLEET_TASK_TYPE]: 1,
//  [START_DEPLOYMENT_FLEET_TASK_TYPE]: 1,
//  [START_TRANSPORT_FLEET_TASK_TYPE]: 1,  // transport resource or troops to a planet
//  [START_COLLECT_RESOURCES_FLEET_TASK_TYPE]: 1,
//  [START_AUTOMATED_SCOUT_FLEET_TASK_TYPE]: 1,
//  [START_SCOUT_FLEET_TASK_TYPE]: 1,
//  [START_CONQUER_FLEET_TASK_TYPE]: 1 // send ships to the target planet
//  [START_PIRATE_ATTACK_FLEET_TASK_TYPE]: 1,
//  [START_ATTACK_FLEET_TASK_TYPE]: 1,
//  [START_COUNTERATTACK_FLEET_TASK_TYPE]: 1,
//  [START_EXPEDITION_FLEET_TASK_TYPE]: 1,
// }

export type TaskHandler<Type extends TaskType> = (
  task: ITaskTypeDocument<Type>,
  second: number
) => Promise<Document[]>

// optional handler executed when a task fails (example: notify the player). The changes of the
// failed task were rolled back: it runs in a new transaction together with the ERROR status
export type TaskErrorHandler<Type extends TaskType> = (
  task: ITaskTypeDocument<Type>,
  errorDetails: string,
  second: number
) => Promise<unknown>

type TaskHandlerType = {
  [Type in TaskType]: {
    handler: TaskHandler<Type>
    onError?: TaskErrorHandler<Type>
    priority: taskPriority[Type]
  }
}

// The tasks are processed one by one, each one in its own transaction (see processTasks)
export const TASK_HANDLER: TaskHandlerType = {
  [NEW_PLAYER_TASK_TYPE]: {
    handler: processCreateNewPlayerTask,
    priority: TASK_PRIORITY[NEW_PLAYER_TASK_TYPE]
  },
  [FINISH_RESEARCH_TASK_TYPE]: {
    handler: processFinishResearchTask,
    priority: TASK_PRIORITY[FINISH_RESEARCH_TASK_TYPE]
  },
  [START_RESEARCH_TASK_TYPE]: {
    handler: processStartResearchTask,
    onError: processStartResearchTaskError,
    priority: TASK_PRIORITY[START_RESEARCH_TASK_TYPE]
  },
  [START_BUILD_UNITS_TASK_TYPE]: {
    handler: processStartBuildUnitsTask,
    onError: processStartBuildUnitsTaskError,
    priority: TASK_PRIORITY[START_BUILD_UNITS_TASK_TYPE]
  },
  [FINISH_BUILD_UNITS_TASK_TYPE]: {
    handler: processFinishBuildUnitsTask,
    priority: TASK_PRIORITY[FINISH_BUILD_UNITS_TASK_TYPE]
  },
  [FINISH_FLEET_TASK_TYPE]: {
    handler: processFinishFleetTask,
    priority: TASK_PRIORITY[FINISH_FLEET_TASK_TYPE]
  },
  [START_FLEET_TASK_TYPE]: {
    handler: processStartFleetTask,
    onError: processStartFleetTaskError,
    priority: TASK_PRIORITY[START_FLEET_TASK_TYPE]
  }
}
