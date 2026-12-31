import { Document } from 'mongoose'

import processTasks from '../../application/engine/processTasks'
import createStartFleetTask from '../../application/tasks/factories/createStartFleetTask'
import getTaskModel, { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import PlayerUnitsModel from '../../infrastructure/mongodb/models/PlayerUnitsModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from '../../infrastructure/mongodb/models/PlayerModel'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'
import engineRepository from '../../infrastructure/mongodb/repositories/engineRepository'
import { FleetTypes } from '../../domain/types/IFleet'
import { StartFleetTaskType } from '../../domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from '../mocks/playerMocks'
import { AVAILABLE_PLANET_TEST_1, PRINCIPAL_PLANET_TEST_1 } from '../mocks/planetMocks'

export type FleetTestContext = {
  state: { lastProcessedTime: number }
  player: IPlayerDocument
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
}

export async function getFleetTestContext(): Promise<FleetTestContext> {
  const state = await engineRepository.getState()

  const player = (await playerRepository.findPlayerByUsername(PLAYER_TEST_1_PIRATE.user.username))!

  const fromPlanet = (await planetRepository.findPlanetByCoordinates(
    PRINCIPAL_PLANET_TEST_1.coordinates
  ))!

  const toPlanet = (await planetRepository.findPlanetByCoordinates(
    AVAILABLE_PLANET_TEST_1.coordinates
  ))!

  return { state, player, fromPlanet, toPlanet }
}

// Without a player, they are an independent garrison.
export async function addUnitsToPlanet(
  player: IPlayerDocument | null,
  planet: IPlanetDocument,
  units: { unitName: string; amount: number }[]
) {
  const allUnits = await unitRepository.findUnits()

  const playerUnits = new PlayerUnitsModel({
    ...(player && { player }),
    planet,
    units: units.map(({ unitName, amount }) => ({
      unit: allUnits.find((unit) => unit.name === unitName)!,
      amount
    }))
  })

  return playerUnits.save()
}

export async function createStartFleetTestTask(
  { player, fromPlanet, toPlanet }: FleetTestContext,
  fleetUnits: { unitName: string; amount: number }[],
  fleetType: FleetTypes = 'EXPLORE_FLEET_TYPE',
  resources = 0,
  executeTaskAt?: number,
  deposit?: number
) {
  const allUnits = await unitRepository.findUnits()

  const startFleetTask = createStartFleetTask(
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

export async function processTestTasks(tasks: Document[], state: { lastProcessedTime: number }) {
  await processTasks(tasks as ITaskDocument[], state)
}
