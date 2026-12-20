import planBuild from '../../domain/units/planBuild'
import { buildUnitsType } from '../../domain/units/buildQueues'
import { createTask } from './taskFactory'
import {
  StartBuildUnitsTaskType,
  FinishBuildUnitsTaskType,
  FINISH_BUILD_UNITS_TASK_TYPE
} from '../../domain/types/ITask'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import GameEngineError from '../../domain/errors/GameEngineError'
import getPlayerUnit from '../../domain/units/getPlayerUnit'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'

async function processStartBuildUnitsTask(
  task: ITaskTypeDocument<StartBuildUnitsTaskType>,
  second: number
) {
  // get all the required data from DB
  const player = await playerRepository.findForBuild(task.data.playerId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  const planet = player.planets.colonies.find(
    (playerColony) => playerColony._id.toString() === task.data.planetId
  )

  if (!planet || planet.ownerId !== task.data.playerId || planet.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }

  const unit = getPlayerUnit(player, task.data.build.unitId, planet)

  if (!unit) {
    throw new GameEngineError('INVALID_UNIT')
  }

  const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())
  const playerFleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())

  const { energy, resourceCost, duration, executeTaskAt } = planBuild(
    player,
    planet,
    unit,
    task.data.build.amount,
    playerUnits,
    playerFleets,
    second
  )
  const finishBuildUnitsTask = createTask({
    type: FINISH_BUILD_UNITS_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      planetId: planet._id.toString(),
      build: {
        unitId: task.data.build.unitId,
        amount: task.data.build.amount,
        unitType: unit.type,
        duration,
        resourceCost,
        energy
      }
    },
    parent: task,
    isCancellable: true,
    executeTaskAt
  })
  const taskModel = getTaskModel<FinishBuildUnitsTaskType>()
  const newTask = new taskModel(finishBuildUnitsTask)

  planet.unitBuild[buildUnitsType[unit.type]].activeBuild = {
    unitId: unit._id.toString(),
    unitName: unit.name,
    unitType: unit.type,
    amount: task.data.build.amount,
    taskId: newTask._id.toString(),
    executeTaskAt,
    energy,
    resourceCost
  }

  planet.resources -= resourceCost

  // sequential saves: the task is processed in a transaction (see processTasks)
  await newTask.save()
  await planet.save()
  return [newTask]
}

export default processStartBuildUnitsTask
