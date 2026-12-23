import { nextBuild } from './continueQueue'
import { buildUnitsType } from '../../domain/units/buildQueues'
import { IPoint } from '../../domain/types/IPoint'
import { FinishBuildUnitsTaskType } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import PointModel from '../../infrastructure/mongodb/models/PointModel'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import upgradeBonus from '../../domain/bonus/upgradeBonus'
import hasBonus from '../../domain/shared/hasBonus'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import getTotalAmountOfUnits from '../../domain/units/getTotalAmountOfUnits'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import getPlayerUnit from '../../domain/units/getPlayerUnit'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'

async function processFinishBuildUnitsTask(
  task: ITaskTypeDocument<FinishBuildUnitsTaskType>,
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

  const active = planet.unitBuild[buildUnitsType[unit.type]].activeBuild
  if (
    active?.taskId !== task._id.toString() ||
    active.unitId !== task.data.build.unitId ||
    active.amount !== task.data.build.amount ||
    active.resourceCost !== task.data.build.resourceCost
  ) {
    throw new GameEngineError('INVALID_ACTIVE_BUILD')
  }

  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    planet._id.toString()
  )

  const unitsInThePlanet =
    playerUnitsInThePlanet ||
    new PlayerUnitsModel({
      planet,
      player,
      units: []
    })

  if (!unitsInThePlanet.units.length) {
    unitsInThePlanet.stationedAt = second
  }
  const planetUnit = unitsInThePlanet.units.find(
    (planetUnit) => planetUnit.unit._id.toString() === unit._id.toString()
  )

  // add unit or update amount
  if (planetUnit) {
    planetUnit.amount += task.data.build.amount
  } else {
    unitsInThePlanet.units.push({
      unit,
      amount: task.data.build.amount
    })
  }

  // upgrade player bonus if present in the unit
  const hasBonusToUpdate = hasBonus(unit.bonus)

  if (hasBonusToUpdate) {
    const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())
    const PlayerBonus = player.perks.find((perk) => perk.sourceId === unit._id.toString())

    if (PlayerBonus) {
      const fleets = await fleetRepository.findFleetsByPlayerId(String(player._id))
      const totalAmountOfUnits = getTotalAmountOfUnits([...playerUnits, ...fleets], unit)
      PlayerBonus.bonus = upgradeBonus(unit.bonus, totalAmountOfUnits + task.data.build.amount)
    } else {
      player.perks.push({
        bonus: upgradeBonus(unit.bonus, task.data.build.amount),
        sourceId: unit._id.toString(),
        sourceName: unit.name,
        type: 'Unit'
      })
    }
  }

  const point: IPoint = {
    playerId: player._id.toString(),
    taskId: task._id.toString(),
    points: task.data.build.resourceCost,
    sourceId: task.data.build.unitId,
    sourceName: unit.name,
    type: 'Unit',
    second
  }

  const points = new PointModel(point)

  planet.unitBuild[buildUnitsType[unit.type]].activeBuild = undefined

  const next = nextBuild(player, planet, unit.type, second, task)
  await player.save()
  await unitsInThePlanet.save()
  await points.save()
  await planet.save()
  return next ? [await taskRepository.createStartBuildUnitsTask(next)] : []
}

export default processFinishBuildUnitsTask
