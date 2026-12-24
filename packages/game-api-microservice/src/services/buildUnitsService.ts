import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import {
  CANCEL_BUILD_UNITS_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  UPDATE_BUILD_UNITS_QUEUE
} from 'game-engine/dist/domain/types/ITask'
import findPlayer from './findPlayer'
import findPlayerTask from './findPlayerTask'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import createStartBuildUnitsTask from 'game-engine/dist/application/tasks/factories/createStartBuildUnitsTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'
import {
  UnitTypes,
  cancelBuildUnitsResponseType,
  startBuildUnitsResponseType,
  updateBuildUnitsQueueResponseType
} from '../types/Unit'
import { PlanetCoordinatesType } from '../types/Planet'

type BuildUnitsData = {
  username: string
  unitName: string
  amount: number
  executeTaskAt?: number
  planetCoordinates: PlanetCoordinatesType
}

async function startBuildUnits({
  username,
  unitName,
  amount,
  planetCoordinates,
  executeTaskAt
}: BuildUnitsData): Promise<startBuildUnitsResponseType> {
  const player = await findPlayer(username)

  const planet = await planetRepository.findPlanetByCoordinates(planetCoordinates)

  if (!planet) {
    throw new NotFoundError('invalid planet', {
      username,
      planetCoordinates
    })
  }

  const isValidPlanetOwner = planet.ownerId === player._id.toString()

  if (!isValidPlanetOwner) {
    throw new ConflictError('invalid planet owner', {
      username,
      planetCoordinates
    })
  }

  await planet.populate('units')

  const raceUnit = player.race.units.find((unit) => unit.name === unitName)
  const planetUnit = planet.units.find((unit) => unit.name === unitName)

  const unit = raceUnit || planetUnit

  if (!unit) {
    throw new NotFoundError('invalid unit', { unitName })
  }

  checkExecuteTaskAt(executeTaskAt)

  // the game state (active builds, resources, requirements...) is validated by the game engine

  const startBuildUnitTask = createStartBuildUnitsTask(
    player._id.toString(),
    planet._id.toString(),
    unit._id.toString(),
    amount,
    executeTaskAt
  )

  const newTask = await taskRepository.createStartBuildUnitsTask(startBuildUnitTask)

  return { task: cleanTaskFields(newTask) }
}

type UpdateBuildUnitsQueueData = {
  username: string
  unitType: UnitTypes
  buildUnitsQueue: {
    unitName: string
    amount: number
  }[]
  planetCoordinates: PlanetCoordinatesType
}

async function updateBuildUnitsQueue({
  username,
  unitType,
  buildUnitsQueue,
  planetCoordinates
}: UpdateBuildUnitsQueueData): Promise<updateBuildUnitsQueueResponseType> {
  const player = await findPlayer(username)

  const planet = await planetRepository.findPlanetByCoordinates(planetCoordinates)

  if (!planet) {
    throw new NotFoundError('invalid planet', {
      username,
      planetCoordinates
    })
  }

  const isValidPlanetOwner = planet.ownerId === player._id.toString()

  if (!isValidPlanetOwner) {
    throw new ConflictError('invalid planet owner', {
      username,
      planetCoordinates
    })
  }

  await planet.populate('units')

  const isValidQueue = buildUnitsQueue.every(({ unitName }) => {
    const raceUnit = player.race.units.find((unit) => unit.name === unitName)
    const planetUnit = planet.units.find((unit) => unit.name === unitName)

    const unit = raceUnit || planetUnit

    return !!unit && unitType === unit.type
  })

  if (!isValidQueue) {
    throw new NotFoundError('invalid build units queue', { buildUnitsQueue })
  }

  const task = createTask({
    type: UPDATE_BUILD_UNITS_QUEUE,
    data: {
      playerId: player._id.toString(),
      planetId: planet._id.toString(),
      unitType,
      queue: buildUnitsQueue
    }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

type CancelBuildUnitsData = { username: string; taskId: string }

// The game engine checks the owner of the planet and that the build is still active.
async function cancelBuildUnits({
  username,
  taskId
}: CancelBuildUnitsData): Promise<cancelBuildUnitsResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()

  const finishTask = await findPlayerTask(playerId, taskId, FINISH_BUILD_UNITS_TASK_TYPE)

  const task = createTask({
    type: CANCEL_BUILD_UNITS_TASK_TYPE,
    data: {
      playerId,
      planetId: finishTask.data.planetId,
      finishTaskId: finishTask._id.toString()
    }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

const buildUnitsService = {
  startBuildUnits,
  updateBuildUnitsQueue,
  cancelBuildUnits
}

export default buildUnitsService
