import FLEET_ERRORS from '../../domain/errors/fleetErrors'
import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import createFleetErrorMessage from '../messages/createFleetErrorMessage'
import createStartFleetTask from './factories/createStartFleetTask'
import type { Arrival } from './fleetArrival'

export type AutomaticReturn = ReturnType<typeof findAutomaticReturns>[number]

// Read them before they land, because landing empties the fleet.
export function findAutomaticReturns(arrivals: Arrival[]) {
  return arrivals
    .filter(({ fleet }) => fleet.isReturning && fleet.isAutomatic)
    .map(({ task, fleet }) => ({
      task,
      playerId: fleet.playerId,
      units: fleet.units.map(({ unit, amount }) => ({ unit: unit.toObject(), amount })),
      origin: fleet.toPlanet,
      explored: fleet.fromPlanet
    }))
}

// Orders the next trip of a probe that has returned. It is a normal departure in the same second:
// its own validation decides if the probe can leave, and a rejection ends the exploration with a
// message. Returns undefined when there is nothing left to explore.
export async function continueExploration(
  { task, playerId, units, origin, explored }: AutomaticReturn,
  second: number,
  // planets chosen for other probes in this second, which have not left yet
  reservedPlanetIds: string[]
): Promise<ITaskDocument | undefined> {
  const targetIds = await fleetRepository.findExplorationTargetIds(playerId)
  const next = await planetRepository.findNextUnexploredPlanet(playerId, explored.coordinates, [
    ...targetIds,
    ...reservedPlanetIds
  ])

  const fleet = { playerId, units, resources: 0, fleetType: 'EXPLORE_FLEET_TYPE' as const }
  if (!next) {
    const message = await createFleetErrorMessage(
      task,
      FLEET_ERRORS.NO_PLANETS_TO_EXPLORE,
      second,
      {
        ...fleet,
        isAutomatic: true,
        fromPlanetId: String(origin._id),
        toPlanetId: String(explored._id)
      }
    )
    await message?.save()
    return undefined
  }

  reservedPlanetIds.push(String(next._id))
  return taskRepository.createStartFleetTask(
    createStartFleetTask(
      {
        ...fleet,
        isAutomatic: true,
        fromPlanetId: String(origin._id),
        toPlanetId: String(next._id)
      },
      second,
      task
    )
  )
}
