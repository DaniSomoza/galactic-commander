import {
  UPDATE_RESEARCH_QUEUE,
  UPDATE_BUILD_UNITS_QUEUE,
  START_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE,
  PENDING_TASK_STATUS
} from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import { buildUnitsType } from '../../domain/units/buildQueues'
import getFirstUnitInTheBuildQueue from '../../domain/units/getFirstUnitInTheBuildQueue'
import getTaskModel from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import type { TaskHandler } from './taskRegistry'
import { nextResearch, nextBuild } from './continueQueue'

// Several edits can run before the START phase. The committed child reserves
// the slot until then, including when a previous batch was interrupted.
export const updateResearchQueue: TaskHandler<typeof UPDATE_RESEARCH_QUEUE> = async (
  task,
  second
) => {
  const { playerId, queue } = task.data
  const { universeId } = task
  const player = await playerRepository.findForResearch(playerId)
  if (!player || player.universeId !== universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const researches = player.race.researches
  if (!queue.every((name) => researches.some((item) => item.name === name))) {
    throw new GameEngineError('INVALID_RESEARCH')
  }
  const slot = player.researches
  const pending =
    !slot.activeResearch &&
    (await getTaskModel<typeof START_RESEARCH_TASK_TYPE>().findOne({
      universeId,
      type: START_RESEARCH_TASK_TYPE,
      status: PENDING_TASK_STATUS,
      fromQueue: true,
      'data.playerId': playerId
    }))
  if (
    pending &&
    queue.length === slot.queue.length + 1 &&
    researches.some(
      (item) => item.name === queue[0] && item._id.toString() === pending.data.researchId
    ) &&
    slot.queue.every((name, i) => name === queue[i + 1])
  ) {
    return []
  }
  slot.queue = queue
  const start = !slot.activeResearch && !pending && nextResearch(player, second, task)
  await player.save()
  return start ? [await taskRepository.createStartResearchTask(start)] : []
}

export const updateBuildUnitsQueue: TaskHandler<typeof UPDATE_BUILD_UNITS_QUEUE> = async (
  task,
  second
) => {
  const { playerId, planetId, unitType, queue } = task.data
  const { universeId } = task
  const player = await playerRepository.findForBuild(playerId)
  if (!player || player.universeId !== universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  const planet = player.planets.colonies.find((item) => item._id.toString() === planetId)
  if (!planet || planet.ownerId !== playerId || planet.universeId !== universeId) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }
  if (
    !queue.every((item) => getFirstUnitInTheBuildQueue(player, planet, item)?.type === unitType)
  ) {
    throw new GameEngineError('INVALID_UNIT')
  }
  const slot = planet.unitBuild[buildUnitsType[unitType]]
  const units = [...player.race.units, ...planet.units].filter((unit) => unit.type === unitType)
  const pending =
    !slot.activeBuild &&
    (await getTaskModel<typeof START_BUILD_UNITS_TASK_TYPE>().findOne({
      universeId,
      type: START_BUILD_UNITS_TASK_TYPE,
      status: PENDING_TASK_STATUS,
      fromQueue: true,
      'data.playerId': playerId,
      'data.planetId': planetId,
      'data.build.unitId': { $in: units.map((unit) => unit._id.toString()) }
    }))
  if (
    pending &&
    queue.length === slot.queue.length + 1 &&
    units.some(
      (unit) => unit.name === queue[0].unitName && unit._id.toString() === pending.data.build.unitId
    ) &&
    pending.data.build.amount === queue[0].amount &&
    slot.queue.every(
      ({ unitName, amount }, i) =>
        unitName === queue[i + 1].unitName && amount === queue[i + 1].amount
    )
  ) {
    return []
  }
  slot.queue = queue
  const start = !slot.activeBuild && !pending && nextBuild(player, planet, unitType, second, task)
  await planet.save()
  return start ? [await taskRepository.createStartBuildUnitsTask(start)] : []
}
