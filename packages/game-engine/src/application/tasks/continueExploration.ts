import type { TaskErrorHandler, TaskHandler } from './taskRegistry'
import FLEET_ERRORS from '../../domain/errors/fleetErrors'
import {
  CONTINUE_EXPLORATION_TASK_TYPE,
  ContinueExplorationTaskData,
  StartFleetTaskData
} from '../../domain/types/ITask'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import createFleetErrorMessage from '../messages/createFleetErrorMessage'
import startFleet from './startFleet'

type ContinueExploration = typeof CONTINUE_EXPLORATION_TASK_TYPE

// Sends the probe of an automatic exploration to its next planet. It runs after the departures
// ordered by the player, so the planets of the probes that have left are already known.
export const continueExploration: TaskHandler<ContinueExploration> = async (task, second) => {
  const nextPlanet = await findNextPlanet(task.data)

  if (!nextPlanet) {
    const lastTrip = createTrip(task.data, task.data.exploredPlanetId)
    const message = await createFleetErrorMessage(
      task,
      FLEET_ERRORS.NO_PLANETS_TO_EXPLORE,
      second,
      lastTrip
    )
    await message?.save()
    return []
  }

  return startFleet(task, createTrip(task.data, String(nextPlanet._id)), second)
}

// Tells the player why the probe could not leave. The departure was rolled back, so the next
// planet is still the same one.
export const continueExplorationError: TaskErrorHandler<ContinueExploration> = async (
  task,
  error,
  second
) => {
  const nextPlanet = await findNextPlanet(task.data)
  const toPlanetId = nextPlanet ? String(nextPlanet._id) : task.data.exploredPlanetId
  const message = await createFleetErrorMessage(
    task,
    error.message,
    second,
    createTrip(task.data, toPlanetId)
  )
  await message?.save()
}

async function findNextPlanet({ playerId, exploredPlanetId }: ContinueExplorationTaskData) {
  const exploredPlanet = await planetRepository.findPlanetById(exploredPlanetId)
  if (!exploredPlanet) {
    return null
  }
  const targetIds = await fleetRepository.findExplorationTargetIds(playerId)
  return planetRepository.findNextUnexploredPlanet(playerId, exploredPlanet.coordinates, targetIds)
}

// Every trip is a normal exploration.
function createTrip(
  { playerId, fromPlanetId, units }: ContinueExplorationTaskData,
  toPlanetId: string
): StartFleetTaskData {
  return {
    playerId,
    fromPlanetId,
    toPlanetId,
    units,
    resources: 0,
    fleetType: 'EXPLORE_FLEET_TYPE',
    isAutomatic: true
  }
}
