import { Types } from 'mongoose'

import {
  CANCEL_BUILD_UNITS_TASK_TYPE,
  CANCEL_RESEARCH_TASK_TYPE,
  FinishBuildUnitsTaskType,
  FinishResearchTaskType
} from '../../domain/types/ITask'
import { UnitTypes } from '../../domain/types/IUnit'
import GameEngineError from '../../domain/errors/GameEngineError'
import isOrderedInTime from '../../domain/tasks/isOrderedInTime'
import calculateCancelRefund from '../../domain/resources/calculateCancelRefund'
import { buildUnitsType } from '../../domain/units/buildQueues'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import addTaskResult from './addTaskResult'
import type { TaskHandler } from './taskRegistry'
import { nextBuild, nextResearch } from './continueQueue'

const unitTypes = Object.keys(buildUnitsType) as UnitTypes[]

// The refund returns to the planet that paid, before the next item of the queue starts.
export const cancelResearch: TaskHandler<typeof CANCEL_RESEARCH_TASK_TYPE> = async (
  task,
  second
) => {
  const { playerId, finishTaskId } = task.data
  const player = await playerRepository.findForResearch(playerId)
  if (!player) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const planet = player.planets.principal
  if (planet?.ownerId !== playerId) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }
  const active = player.researches.activeResearch
  const finishTask = await taskRepository.findTaskById<FinishResearchTaskType>(
    new Types.ObjectId(finishTaskId)
  )
  if (!active || active.taskId !== finishTaskId || !finishTask) {
    throw new GameEngineError('INVALID_ACTIVE_RESEARCH')
  }
  if (!isOrderedInTime(task.createdAt, active.executeTaskAt)) {
    throw new GameEngineError('INVALID_ACTIVE_RESEARCH')
  }

  const isCancelled = await taskRepository.cancelPendingTask(finishTaskId, second)
  if (!isCancelled) {
    throw new GameEngineError('INVALID_ACTIVE_RESEARCH')
  }
  const refund = calculateCancelRefund({
    resourceCost: finishTask.data.researchResourceCost,
    duration: finishTask.data.researchDuration,
    remainingTime: active.executeTaskAt - second
  })
  planet.resources += refund
  addTaskResult(task, { refund, level: active.level })
  player.researches.activeResearch = undefined
  const next = nextResearch(player, second, task)
  await player.save()
  await planet.save()
  return next ? [await taskRepository.createStartResearchTask(next)] : []
}

export const cancelBuildUnits: TaskHandler<typeof CANCEL_BUILD_UNITS_TASK_TYPE> = async (
  task,
  second
) => {
  const { playerId, planetId, finishTaskId } = task.data
  const player = await playerRepository.findForBuild(playerId)
  if (!player) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const planet = player.planets.colonies.find((colony) => colony._id.toString() === planetId)
  if (!planet || planet.ownerId !== playerId) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }
  const unitType = unitTypes.find(
    (type) => planet.unitBuild[buildUnitsType[type]].activeBuild?.taskId === finishTaskId
  )
  const active = unitType && planet.unitBuild[buildUnitsType[unitType]].activeBuild
  const finishTask = await taskRepository.findTaskById<FinishBuildUnitsTaskType>(
    new Types.ObjectId(finishTaskId)
  )
  if (!unitType || !active || !finishTask) {
    throw new GameEngineError('INVALID_ACTIVE_BUILD')
  }
  if (!isOrderedInTime(task.createdAt, active.executeTaskAt)) {
    throw new GameEngineError('INVALID_ACTIVE_BUILD')
  }

  const isCancelled = await taskRepository.cancelPendingTask(finishTaskId, second)
  if (!isCancelled) {
    throw new GameEngineError('INVALID_ACTIVE_BUILD')
  }
  const refund = calculateCancelRefund({
    resourceCost: active.resourceCost,
    duration: finishTask.data.build.duration,
    remainingTime: active.executeTaskAt - second
  })
  planet.resources += refund
  addTaskResult(task, { refund })
  planet.unitBuild[buildUnitsType[unitType]].activeBuild = undefined
  const next = nextBuild(player, planet, unitType, second, task)
  await planet.save()
  return next ? [await taskRepository.createStartBuildUnitsTask(next)] : []
}
