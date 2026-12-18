import createStartFleetTask from 'game-engine/dist/engine/tasks/utils/createStartFleetTask'
import universeRepository from 'game-engine/dist/repositories/universeRepository'
import playerRepository from 'game-engine/dist/repositories/playerRepository'
import planetRepository from 'game-engine/dist/repositories/planetRepository'
import unitRepository from 'game-engine/dist/repositories/unitRepository'
import taskRepository from 'game-engine/dist/repositories/taskRepository'
import { FleetTypes } from 'game-engine/dist/types/IFleet'
import playerUnitsRepository from 'game-engine/dist/repositories/playerUnitsRepository'
import fleetRepository from 'game-engine/dist/repositories/fleetRepository'
import isValidFleetUnits from 'game-engine/dist/engine/fleets/isValidFleetUnits'
import isValidExploreFleet from 'game-engine/dist/engine/fleets/isValidExploreFleet'
import hasFleetSlotsAvailable from 'game-engine/dist/engine/fleets/hasFleetSlotsAvailable'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'

import { PlanetCoordinatesType } from '../types/Planet'
import cleanTaskFields from '../utils/cleanTaskFields'

type explorePlanetServiceData = {
  username: string
  fleetUnits: { unitName: string; amount: number }[]
  universeName: string
  fromPlanetCoordinates: PlanetCoordinatesType
  toPlanetCoordinates: PlanetCoordinatesType
  executeTaskAt?: number
}

async function explorePlanet({
  username,
  fleetUnits,
  universeName,
  fromPlanetCoordinates,
  toPlanetCoordinates,
  executeTaskAt
}: explorePlanetServiceData) {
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

  // the final validation is performed in the game engine, here we validate the request to provide
  // a quick feedback to the player
  const playerId = player._id.toString()

  const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    playerId,
    fromPlanet._id.toString()
  )

  if (!playerUnitsInThePlanet || !isValidFleetUnits(fleetUnits, playerUnitsInThePlanet.units)) {
    throw new BadRequestError('invalid units in the planet', { fleetUnits, fromPlanetCoordinates })
  }

  const activePlayerFleets = await fleetRepository.findFleetsByPlayerId(playerId)

  if (!hasFleetSlotsAvailable(player, activePlayerFleets.length)) {
    throw new ConflictError('invalid amount of active fleets', {
      activeFleets: activePlayerFleets.length
    })
  }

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

  if (!isValidExploreFleet(fleetUnitsWithIds)) {
    throw new BadRequestError('invalid explore fleet units', { fleetUnits })
  }

  const fleetData = {
    playerId,
    fromPlanetId: fromPlanet._id.toString(),
    toPlanetId: toPlanet._id.toString(),
    units: fleetUnitsWithIds,
    resources: 0,
    fleetType: 'EXPLORE_FLEET_TYPE' as FleetTypes
  }

  const startFleeTask = createStartFleetTask(universeId, fleetData, executeTaskAt)

  const newTask = await taskRepository.createStartFleetTask(startFleeTask)

  return { task: cleanTaskFields(newTask) }
}

const fleetService = {
  explorePlanet
}

export default fleetService
