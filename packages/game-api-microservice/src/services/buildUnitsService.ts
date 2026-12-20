import runInTransaction from 'game-engine/dist/infrastructure/mongodb/runInTransaction'
import isPlanetCoordinates from 'game-engine/dist/domain/planets/isPlanetCoordinates'
import { buildUnitsType } from 'game-engine/dist/domain/units/buildQueues'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import fleetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerUnitsRepository'
import createStartBuildUnitsTask from 'game-engine/dist/application/tasks/factories/createStartBuildUnitsTask'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import cleanPlayerFields from '../utils/cleanPlayerFields'
import { startResearchResponseType, updateResearchQueueResponseType } from '../types/Research'
import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'
import { UnitTypes } from '../types/Unit'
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
}: BuildUnitsData): Promise<startResearchResponseType> {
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
}: UpdateBuildUnitsQueueData): Promise<updateResearchQueueResponseType> {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await runInTransaction(async () => {
    const player = await playerRepository.findPlayerByUsername(username, universeId)

    if (!player) {
      throw new NotFoundError('invalid player', { username, universeName })
    }

    const planet = player.planets.colonies.find((planet) =>
      isPlanetCoordinates(planet, planetCoordinates)
    )
    if (!planet || planet.universeId !== universeId) {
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

    const units = [...player.race.units, ...planet.units].filter((unit) => unit.type === unitType)
    if (!buildUnitsQueue.every((item) => units.some((unit) => unit.name === item.unitName))) {
      throw new NotFoundError('invalid build units queue', { buildUnitsQueue })
    }
    const slot = planet.unitBuild[buildUnitsType[unitType]]
    const playerId = player._id.toString()
    const planetId = planet._id.toString()
    const pending = slot.activeBuild
      ? null
      : await taskRepository.lockPendingBuildStart(
          universeId,
          playerId,
          planetId,
          units.map((unit) => unit._id.toString())
        )
    const [head, ...tail] = buildUnitsQueue
    const unit = units.find((unit) => unit.name === head?.unitName)
    if (
      pending &&
      unit &&
      pending.data.build.unitId === unit._id.toString() &&
      pending.data.build.amount === head.amount &&
      tail.length === slot.queue.length &&
      tail.every(
        ({ unitName, amount }, i) =>
          unitName === slot.queue[i].unitName && amount === slot.queue[i].amount
      )
    ) {
      return player
    }
    if (!slot.activeBuild && !pending && unit) {
      const start = createStartBuildUnitsTask(
        universeId,
        playerId,
        planetId,
        unit._id.toString(),
        head.amount
      )
      await taskRepository.createStartBuildUnitsTask({ ...start, fromQueue: true })
      slot.queue = tail
    } else {
      slot.queue = buildUnitsQueue
    }
    // Even a single-item queue can end up empty again. Force a write so concurrent edits conflict.
    planet.increment()
    await planet.save()
    return player
  })
  const fleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())
  const playerUnits = await playerUnitsRepository.findPlayerUnits(player._id.toString())

  return { player: cleanPlayerFields(player, fleets, playerUnits) }
}

const buildUnitsService = {
  startBuildUnits,
  updateBuildUnitsQueue
}

export default buildUnitsService
