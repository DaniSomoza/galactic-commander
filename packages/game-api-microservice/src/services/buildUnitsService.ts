import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import { UPDATE_BUILD_UNITS_QUEUE } from 'game-engine/dist/domain/types/ITask'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import createStartBuildUnitsTask from 'game-engine/dist/application/tasks/factories/createStartBuildUnitsTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'
import {
  UnitTypes,
  startBuildUnitsResponseType,
  updateBuildUnitsQueueResponseType
} from '../types/Unit'
import { PlanetCoordinatesType } from '../types/Planet'

type BuildUnitsData = {
  username: string
  unitName: string
  amount: number
  universeName: string
  executeTaskAt?: number
  planetCoordinates: PlanetCoordinatesType
}

async function startBuildUnits({
  username,
  unitName,
  amount,
  universeName,
  planetCoordinates,
  executeTaskAt
}: BuildUnitsData): Promise<startBuildUnitsResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await playerRepository.findPlayerByUsername(username, universeId)

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  const planet = await planetRepository.findPlanetByCoordinates(planetCoordinates, universeId)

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

  const raceUnit = player.race.units.find((unit) => unit.name === unitName)
  const planetUnit = planet.units.find((unit) => unit.name === unitName)

  const unit = raceUnit || planetUnit

  if (!unit) {
    throw new NotFoundError('invalid unit', { unitName })
  }

  checkExecuteTaskAt(executeTaskAt)

  // the game state (active builds, resources, requirements...) is validated by the game engine

  const startBuildUnitTask = createStartBuildUnitsTask(
    universeId,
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
  universeName: string
  unitType: UnitTypes
  buildUnitsQueue: {
    unitName: string
    amount: number
  }[]
  planetCoordinates: PlanetCoordinatesType
}

async function updateBuildUnitsQueue({
  username,
  universeName,
  unitType,
  buildUnitsQueue,
  planetCoordinates
}: UpdateBuildUnitsQueueData): Promise<updateBuildUnitsQueueResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await playerRepository.findPlayerByUsername(username, universeId)

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  const planet = await planetRepository.findPlanetByCoordinates(planetCoordinates, universeId)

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
    universeId,
    data: {
      playerId: player._id.toString(),
      planetId: planet._id.toString(),
      unitType,
      queue: buildUnitsQueue
    }
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

const buildUnitsService = {
  startBuildUnits,
  updateBuildUnitsQueue
}

export default buildUnitsService
