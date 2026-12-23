import getTransportError from 'game-engine/dist/domain/fleets/getTransportError'
import canLoadResources from 'game-engine/dist/domain/fleets/canLoadResources'
import createStartFleetTask from 'game-engine/dist/application/tasks/factories/createStartFleetTask'
import universeRepository from 'game-engine/dist/infrastructure/mongodb/repositories/universeRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import { FleetTypes } from 'game-engine/dist/domain/types/IFleet'
import isValidExploreFleet from 'game-engine/dist/domain/fleets/isValidExploreFleet'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'

import { DeployFleetData } from '../types/Fleets'
import cleanTaskFields from '../utils/cleanTaskFields'
import checkExecuteTaskAt from '../utils/checkExecuteTaskAt'

type FleetOrder = DeployFleetData & { username: string; fleetType: FleetTypes }

async function submitFleet({
  fleetType,
  resources,
  username,
  fleetUnits,
  universeName,
  fromPlanetCoordinates,
  toPlanetCoordinates,
  executeTaskAt
}: FleetOrder) {
  const universe = await universeRepository.findUniverseByName(universeName)

  if (!universe) {
    throw new NotFoundError('invalid universe', { universeName })
  }

  const universeId = universe._id.toString()

  const player = await playerRepository.findPlayerByUsername(username, universeId)

  if (!player) {
    throw new NotFoundError('invalid player', { username, universeName })
  }

  const fromPlanet = await planetRepository.findPlanetByCoordinates(
    fromPlanetCoordinates,
    universeId
  )

  if (!fromPlanet) {
    throw new NotFoundError('invalid from planet', {
      username,
      fromPlanetCoordinates
    })
  }

  const toPlanet = await planetRepository.findPlanetByCoordinates(toPlanetCoordinates, universeId)

  if (!toPlanet) {
    throw new NotFoundError('invalid to planet', {
      username,
      toPlanetCoordinates
    })
  }

  if (fromPlanet._id.equals(toPlanet._id)) {
    throw new BadRequestError('invalid planet', { fromPlanetCoordinates, toPlanetCoordinates })
  }

  if (fleetType !== 'EXPLORE_FLEET_TYPE') {
    const playerId = player._id.toString()
    if (!toPlanet.exploredBy.includes(playerId)) {
      throw new BadRequestError('unexplored destination', {})
    }
    if (!canLoadResources(fromPlanet, playerId) && resources > 0) {
      throw new BadRequestError('invalid resources', {})
    }
  }

  if (fleetType === 'ATTACK_FLEET_TYPE' && resources !== 0) {
    throw new BadRequestError('invalid resources', {})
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
    fleetType
  }

  const startFleetTask = createStartFleetTask(universeId, fleetData, executeTaskAt)

  const newTask = await taskRepository.createStartFleetTask(startFleetTask)

  return { task: cleanTaskFields(newTask) }
}

export default { submitFleet }
