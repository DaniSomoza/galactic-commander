import { Document } from 'mongoose'

import processTasks from '../../engine/processTasks'
import createStartFleetTask from '../../engine/tasks/utils/createStartFleetTask'
import getTaskModel, { ITaskDocument } from '../../models/TaskModel'
import PlayerUnitsModel from '../../models/PlayerUnitsModel'
import { IPlanetDocument } from '../../models/PlanetModel'
import { IPlayerDocument } from '../../models/PlayerModel'
import { IUniverseDocument } from '../../models/UniverseModel'
import planetRepository from '../../repositories/planetRepository'
import playerRepository from '../../repositories/playerRepository'
import unitRepository from '../../repositories/unitRepository'
import universeRepository from '../../repositories/universeRepository'
import { FleetTypes } from '../../types/IFleet'
import { StartFleetTaskType } from '../../types/ITask'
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
  executeTaskAt?: number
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
