import getTaskModel, {
  ITaskDocument,
  ITaskTypeDocument
} from '../../infrastructure/mongodb/models/TaskModel'
import { IPlayerDocument } from '../../infrastructure/mongodb/models/PlayerModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { UnitTypes } from '../../domain/types/IUnit'
import {
  ERROR_TASK_STATUS,
  ITask,
  StartBuildUnitsTaskType,
  StartResearchTaskType,
  TaskData
} from '../../domain/types/ITask'
import GameEngineError, { GameErrorCode } from '../../domain/errors/GameEngineError'
import getFirstUnitInTheBuildQueue from '../../domain/units/getFirstUnitInTheBuildQueue'
import { buildUnitsType } from '../../domain/units/buildQueues'
import { ParentTask } from './taskFactory'
import createStartBuildUnitsTask from './factories/createStartBuildUnitsTask'
import createStartResearchTask from './factories/createStartResearchTask'

// Both finish and rejection paths consume the same queue. Persist the updated owner
// and child together, inside the caller's transaction.
export function nextResearch(player: IPlayerDocument, second: number, parent: ParentTask) {
  const queue = player.researches.queue
  const research = player.race.researches.find((item) => item.name === queue[0])
  if (!research) {
    return
  }
  queue.shift()
  return createStartResearchTask(player._id.toString(), research._id.toString(), second, parent)
}

export function nextBuild(
  player: IPlayerDocument,
  planet: IPlanetDocument,
  type: UnitTypes,
  second: number,
  parent: ParentTask
) {
  const queue = planet.unitBuild[buildUnitsType[type]].queue
  const item = queue[0]
  const unit = getFirstUnitInTheBuildQueue(player, planet, item)
  if (!unit || !item) {
    return
  }
  queue.shift()
  return createStartBuildUnitsTask(
    player._id.toString(),
    planet._id.toString(),
    unit._id.toString(),
    item.amount,
    second,
    parent
  )
}

type StartTaskType = StartResearchTaskType | StartBuildUnitsTaskType

// The rest of the second runs between two attempts of a queue. Other work of the player and the
// arrivals (deliveries, battles) can change the result of the next items, so then only one item is
// taken from the queue and the others wait for the next batch. The parent of the task has already
// run, and it only created this task.
export function canCheckQueue(task: ITaskTypeDocument<StartTaskType>, batch: ITaskDocument[]) {
  return batch.every((other) => {
    const isItselfOrParent = other._id.equals(task._id) || String(other._id) === task.parentTaskId
    const isOfAnotherPlayer = 'playerId' in other.data && other.data.playerId !== task.data.playerId
    return isItselfOrParent || isOfAnotherPlayer
  })
}

// Limits the time and the size of a transaction. The queues can be longer.
export const MAX_QUEUE_REJECTIONS_PER_BATCH = 200

type QueueCheck<Type extends StartTaskType> = {
  takeNext: (parent: ParentTask) => ITask<Type> | undefined
  // throws the reason if the item cannot start
  checkStart: (data: TaskData<Type>) => void
  continueErrors: GameErrorCode[]
}

// Takes items until one can start, the queue ends or the limit is reached. A rejection does not change
// the state of the player, so all of them use the data that the caller has loaded. The next item is
// still a pending task, which validates everything: after the limit, it is one without checking, and
// the queue continues from it in the next batch. Each rejected item keeps its own record for the task log.
export function findNextStart<Type extends StartTaskType>(
  parent: ParentTask,
  second: number,
  { takeNext, checkStart, continueErrors }: QueueCheck<Type>
) {
  const rejected: ITaskTypeDocument<Type>[] = []
  let next = takeNext(parent)
  while (next && rejected.length < MAX_QUEUE_REJECTIONS_PER_BATCH) {
    const startedAt = Date.now()
    const error = findRejection(checkStart, next.data)
    if (!error) {
      break
    }
    const rejectedTask = createRejectedTask(next, error, second, startedAt)
    rejected.push(rejectedTask)
    next = continueErrors.includes(error.code) ? takeNext(rejectedTask) : undefined
  }
  return { next, rejected }
}

// Only the game rules reject an item. Any other error stops the engine cycle.
function findRejection<Data>(checkStart: (data: Data) => void, data: Data) {
  try {
    checkStart(data)
  } catch (error) {
    if (error instanceof GameEngineError) {
      return error
    }
    throw error
  }
}

function createRejectedTask<Type extends StartTaskType>(
  task: ITask<Type>,
  error: GameEngineError,
  second: number,
  startedAt: number
) {
  const now = Date.now()
  const TaskModel = getTaskModel<Type>()
  return new TaskModel({
    ...task,
    status: ERROR_TASK_STATUS,
    processedAt: second,
    processingDuration: now - startedAt,
    errorCode: error.code,
    errorDetails: error.message,
    history: [...task.history, { taskStatus: ERROR_TASK_STATUS, updatedAt: now }]
  })
}
