import { Document } from 'mongoose'

import processTasks from '../../application/engine/processTasks'
import createStartFleetTask from '../../application/tasks/factories/createStartFleetTask'
import getTaskModel, { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from '../../infrastructure/mongodb/models/PlayerModel'
import { IUniverseDocument } from '../../infrastructure/mongodb/models/UniverseModel'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'
import universeRepository from '../../infrastructure/mongodb/repositories/universeRepository'
import { FleetTypes } from '../../domain/types/IFleet'
import { StartFleetTaskType } from '../../domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from '../mocks/playerMocks'
import { AVAILABLE_PLANET_TEST_1, PRINCIPAL_PLANET_TEST_1 } from '../mocks/planetMocks'
import UNIVERSE_TEST_MOCK from '../mocks/universeMocks'

export type FleetTestContext = {
  universe: IUniverseDocument
  player: IPlayerDocument
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
}

export async function getFleetTestContext(): Promise<FleetTestContext> {
  const universe = (await universeRepository.findUniverseByName(UNIVERSE_TEST_MOCK.name))!
  const universeId = universe._id.toString()

  const player = (await playerRepository.findPlayerByUsername(
    PLAYER_TEST_1_PIRATE.user.username,
    universeId
  ))!

  const fromPlanet = (await planetRepository.findPlanetByCoordinates(
    PRINCIPAL_PLANET_TEST_1.coordinates
  ))!

  const toPlanet = (await planetRepository.findPlanetByCoordinates(
    AVAILABLE_PLANET_TEST_1.coordinates
  ))!

  return { universe, player, fromPlanet, toPlanet }
}

export async function addUnitsToPlanet(
  player: IPlayerDocument,
  planet: IPlanetDocument,
  units: { unitName: string; amount: number }[]
) {
  const allUnits = await unitRepository.findUnits()

  const playerUnits = new PlayerUnitsModel({
    player,
    planet,
    units: units.map(({ unitName, amount }) => ({
      unit: allUnits.find((unit) => unit.name === unitName)!,
      amount
    }))
  })

  return playerUnits.save()
}

export async function createStartFleetTestTask(
  { universe, player, fromPlanet, toPlanet }: FleetTestContext,
  fleetUnits: { unitName: string; amount: number }[],
  fleetType: FleetTypes = 'EXPLORE_FLEET_TYPE',
  resources = 0,
  executeTaskAt?: number,
  deposit?: number
) {
  const allUnits = await unitRepository.findUnits()

  const startFleetTask = createStartFleetTask(
    universe._id.toString(),
    {
      playerId: player._id.toString(),
      fromPlanetId: fromPlanet._id.toString(),
      toPlanetId: toPlanet._id.toString(),
      units: fleetUnits.map(({ unitName, amount }) => ({
        unit: allUnits.find((unit) => unit.name === unitName)!.toObject(),
        amount
      })),
      resources,
      deposit,
      fleetType
    },
    executeTaskAt
  )

  const taskModel = getTaskModel<StartFleetTaskType>()
  return taskModel.create(startFleetTask)
}

export async function processTestTasks(tasks: Document[], universe: IUniverseDocument) {
  await processTasks(tasks as ITaskDocument[], universe)
}
