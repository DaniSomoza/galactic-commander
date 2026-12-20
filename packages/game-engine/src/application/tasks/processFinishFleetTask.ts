import completionTime from '../../domain/tasks/completionTime'
import { createTask, ParentTask } from './taskFactory'
import FleetModel, { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import getTaskModel, { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { FINISH_FLEET_TASK_TYPE, FinishFleetTaskType, ITask } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import createExplorationReport from '../messages/createExplorationReport'

async function processFinishFleetTask(
  task: ITaskTypeDocument<FinishFleetTaskType>,
  second: number
) {
  // get all the required data from DB
  const player = await playerRepository.findForFlight(task.data.playerId)
  const fromPlanet = await planetRepository.findPlanetById(task.data.fromPlanetId)
  const toPlanet = await planetRepository.findPlanetById(task.data.toPlanetId)
  const fleet = await fleetRepository.findFleetById(task.data.fleetId)

  if (!player || player.universeId !== task.universeId) {
    throw new GameEngineError('INVALID_PLAYER')
  }

  if (!fromPlanet) {
    throw new GameEngineError('INVALID_FROM_PLANET')
  }

  if (!toPlanet) {
    throw new GameEngineError('INVALID_TO_PLANET')
  }

  if (toPlanet._id.equals(fromPlanet._id)) {
    throw new GameEngineError('INVALID_PLANET')
  }

  if (
    !fleet ||
    fleet.isFinished ||
    fleet.taskId !== task._id.toString() ||
    fleet.playerId !== task.data.playerId ||
    fleet.isReturning !== task.data.isReturning ||
    fromPlanet.universeId !== task.universeId ||
    toPlanet.universeId !== task.universeId ||
    fleet.resources !== task.data.resources ||
    fleet.fleetType !== task.data.fleetType ||
    fleet.arriveAt !== task.data.arriveAt ||
    fleet.units.length !== task.data.units.length ||
    fleet.units.some(
      ({ unit, amount }) =>
        !task.data.units.some((saved) => saved.unit.name === unit.name && saved.amount === amount)
    ) ||
    !fleet.fromPlanet?._id.equals(fromPlanet._id) ||
    !fleet.toPlanet?._id.equals(toPlanet._id)
  ) {
    throw new GameEngineError('INVALID_FLEET')
  }

  if (task.data.isReturning) {
    return processReturningFleetTask({
      fleet,
      player,
      toPlanet,
      taskData: task.data
    })
  }

  if (task.data.fleetType === 'EXPLORE_FLEET_TYPE') {
    return processFinishExploreFleetTask({
      parent: task,
      fleet,
      player,
      fromPlanet,
      toPlanet,
      taskData: task.data,
      second
    })
  }

  throw new GameEngineError('FLEET_TYPE_NOT_IMPLEMENTED')
}

export default processFinishFleetTask

type ReturningFleetType = {
  fleet: IFleetDocument
  player: FlightPlayer
  toPlanet: IPlanetDocument
  taskData: ITask<'FINISH_FLEET_UNITS_TASK'>['data']
}

async function processReturningFleetTask({
  fleet,
  player,
  toPlanet,
  taskData
}: ReturningFleetType) {
  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    player._id.toString(),
    toPlanet._id.toString()
  )

  const unitsInThePlanet =
    playerUnitsInThePlanet ||
    new PlayerUnitsModel({
      planet: toPlanet,
      player,
      units: []
    })

  // restore units in the fleet planet
  for (let i = 0; i < taskData.units.length; i++) {
    const fleetUnit = taskData.units[i]

    const planetUnit = unitsInThePlanet.units.find(({ unit }) => unit.name === fleetUnit.unit.name)

    if (planetUnit) {
      planetUnit.amount += fleetUnit.amount
    } else {
      const unit = fleet.units.find((item) => item.unit.name === fleetUnit.unit.name)?.unit

      if (!unit) {
        throw new GameEngineError('INVALID_FLEET_UNIT')
      }

      unitsInThePlanet.units.push({
        unit,
        amount: fleetUnit.amount
      })
    }
  }

  // planet resources
  toPlanet.resources += fleet.resources

  fleet.isFinished = true

  await fleet.save()
  await unitsInThePlanet.save()
  await toPlanet.save()
  return []
}

type FinishExploreFleetType = {
  parent: ParentTask
  fleet: IFleetDocument
  player: FlightPlayer
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  taskData: ITask<'FINISH_FLEET_UNITS_TASK'>['data']
  second: number
}

async function processFinishExploreFleetTask({
  parent,
  fleet,
  player,
  fromPlanet,
  toPlanet,
  taskData,
  second
}: FinishExploreFleetType) {
  if (!Number.isSafeInteger(fleet.duration)) {
    throw new GameEngineError('INVALID_FLEET_DURATION')
  }
  const executeTaskAt = completionTime(second, fleet.duration, 'INVALID_FLEET_DURATION')

  // finish actual fleet
  fleet.isFinished = true

  // create returning fleet
  const newReturningFleet = new FleetModel({
    playerId: player._id.toString(),
    units: taskData.units,
    isReturning: true,
    isFinished: false,
    fromPlanet: toPlanet,
    toPlanet: fromPlanet,
    startedAt: second,
    arriveAt: executeTaskAt,
    duration: fleet.duration,
    fleetType: taskData.fleetType,
    resources: 0
  })

  toPlanet.isExplored = true

  const finishFleetTask = createTask({
    type: FINISH_FLEET_TASK_TYPE,
    universeId: player.universeId,
    data: {
      playerId: player._id.toString(),
      fromPlanetId: toPlanet._id.toString(),
      toPlanetId: fromPlanet._id.toString(),
      units: taskData.units,
      resources: 0,
      fleetType: taskData.fleetType,
      allUnitsInThePlanet: taskData.allUnitsInThePlanet,
      allResourcesInThePlanet: taskData.allResourcesInThePlanet,
      isReturning: true,
      arriveAt: executeTaskAt,
      fleetId: newReturningFleet._id.toString()
    },
    parent,
    isCancellable: true,
    executeTaskAt
  })
  const taskModel = getTaskModel<FinishFleetTaskType>()
  const newTask = new taskModel(finishFleetTask)

  newReturningFleet.taskId = newTask._id.toString()

  // create the exploration report
  const planetOwner = toPlanet.ownerId
    ? await playerRepository.findForFlight(toPlanet.ownerId)
    : null
  const unitsInThePlanet = await playerUnitsRepository.findUnitsInThePlanet(toPlanet._id.toString())

  const explorationReport = createExplorationReport({
    player,
    planet: toPlanet,
    planetOwner,
    unitsInThePlanet,
    fleetId: fleet._id.toString(),
    fromPlanetCoordinates: fromPlanet.coordinates,
    second
  })

  const isAlreadyExplored = toPlanet.exploredBy.some(
    (exploredPlayer) => exploredPlayer === player._id.toString()
  )

  if (!isAlreadyExplored) {
    toPlanet.exploredBy.push(player._id.toString())
  }

  await newTask.save()
  await toPlanet.save()
  await fleet.save()
  await newReturningFleet.save()
  await explorationReport.save()
  return [newTask]
}
