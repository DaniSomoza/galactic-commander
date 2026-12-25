import { Types } from 'mongoose'

import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
  RECALL_FLEET_TASK_TYPE,
  STOP_EXPLORATION_TASK_TYPE
} from 'game-engine/dist/domain/types/ITask'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import getTransportError from 'game-engine/dist/domain/fleets/getTransportError'
import localMission from 'game-engine/dist/domain/fleets/localMission'
import createStartFleetTask from 'game-engine/dist/application/tasks/factories/createStartFleetTask'
import findPlayer from './findPlayer'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import { FleetTypes } from 'game-engine/dist/domain/types/IFleet'
import isValidExploreFleet from 'game-engine/dist/domain/fleets/isValidExploreFleet'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'

import { DeployFleetData, RecallFleetData, StopExplorationData } from '../types/Fleets'
import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'

type FleetOrder = DeployFleetData & {
  username: string
  fleetType: FleetTypes
  isAutomatic?: boolean
}

async function submitFleet({
  fleetType,
  resources,
  deposit,
  username,
  fleetUnits,
  fromPlanetCoordinates,
  toPlanetCoordinates,
  executeTaskAt,
  isAutomatic
}: FleetOrder) {
  const player = await findPlayer(username)

  const fromPlanet = await planetRepository.findPlanetByCoordinates(fromPlanetCoordinates)

  if (!fromPlanet) {
    throw new NotFoundError('invalid from planet', {
      username,
      fromPlanetCoordinates
    })
  }

  const toPlanet = await planetRepository.findPlanetByCoordinates(toPlanetCoordinates)

  if (!toPlanet) {
    throw new NotFoundError('invalid to planet', {
      username,
      toPlanetCoordinates
    })
  }

  if (fromPlanet._id.equals(toPlanet._id) && !localMission(fleetType)) {
    throw new BadRequestError('invalid planet', { fromPlanetCoordinates, toPlanetCoordinates })
  }

  checkExecuteTaskAt(executeTaskAt)

  // only the request is validated here (planets, units and fleet type rules). The game state
  // (units in the planet, fleet slots...) is validated by the game engine when the task is executed,
  // so players can schedule fleets with units that are not built yet
  const units = await unitRepository.findUnits()

  const fleetUnitsWithIds = fleetUnits.map(({ unitName, amount }) => {
    const unit = units.find((unit) => unit.name === unitName)

    if (!unit) {
      throw new NotFoundError('invalid unit', { unitName })
    }

    return {
      unit: unit.toObject(),
      amount
    }
  })

  if (
    fleetType !== 'EXPLORE_FLEET_TYPE' &&
    (!fleetUnitsWithIds.some(({ unit }) => unit.type === 'SPACESHIP') ||
      fleetUnitsWithIds.some(({ unit }) => unit.type === 'DEFENSE'))
  ) {
    throw new BadRequestError('invalid fleet units', {})
  }
  if (fleetType === 'EXPLORE_FLEET_TYPE' && !isValidExploreFleet(fleetUnitsWithIds)) {
    throw new BadRequestError('invalid explore fleet units', { fleetUnits })
  }

  const transportError = getTransportError(fleetUnitsWithIds, fleetType)
  if (transportError) {
    throw new BadRequestError(transportError, {})
  }

  const fleetData = {
    playerId: player._id.toString(),
    fromPlanetId: fromPlanet._id.toString(),
    toPlanetId: toPlanet._id.toString(),
    units: fleetUnitsWithIds,
    resources,
    deposit,
    fleetType,
    isAutomatic
  }

  const startFleetTask = createStartFleetTask(fleetData, executeTaskAt)

  const newTask = await taskRepository.createStartFleetTask(startFleetTask)

  return { task: cleanTaskFields(newTask) }
}

// The finish task of the flight identifies it.
async function findOwnFlight(username: string, taskId: string) {
  const player = await findPlayer(username)
  const playerId = player._id.toString()

  const finishTask = await taskRepository.findTaskById<FinishFleetTaskType>(
    new Types.ObjectId(taskId)
  )
  // a flight of another player returns the same error as one that does not exist
  if (
    finishTask?.type !== FINISH_FLEET_TASK_TYPE ||
    !(await fleetRepository.ownsFleet(playerId, finishTask.data.fleetId))
  ) {
    throw new NotFoundError('invalid task', { taskId })
  }

  return { playerId, fleetId: finishTask.data.fleetId, finishTaskId: finishTask._id.toString() }
}

// The engine checks if it can still be recalled.
async function recallFleet({ username, taskId }: RecallFleetData & { username: string }) {
  const data = await findOwnFlight(username, taskId)
  const task = createTask({ type: RECALL_FLEET_TASK_TYPE, data })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

// The engine checks if the exploration is still automatic.
async function stopExploration({ username, taskId }: StopExplorationData & { username: string }) {
  const data = await findOwnFlight(username, taskId)
  const task = createTask({ type: STOP_EXPLORATION_TASK_TYPE, data })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

export default { submitFleet, recallFleet, stopExploration }
