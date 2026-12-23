import PlanetModel from '../../infrastructure/mongodb/models/PlanetModel'
import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { Transaction } from '../tasks/taskExecutor'
import { logger, failureContext, taskContext } from '../../infrastructure/logging/engineLogger'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import calculateResourceProduction from '../../domain/resources/calculateResourceProduction'
import computedBonus from '../../domain/bonus/computedBonus'
// Production precedes the handlers. A retry of the same second must not pay twice or
// move a planet clock backwards. Keep each player's reads and writes in one transaction.
export default async function processResourceProduction(
  tasks: ITaskDocument[],
  second: number,
  transact: Transaction
) {
  const players = new Map<string, ITaskDocument>()
  for (const task of tasks) {
    const { data } = task
    if ('playerId' in data) {
      players.set(data.playerId, task)
    }
  }

  for (const [playerId, task] of players) {
    await transact(async () => {
      await produceForPlayer(playerId, second)
    }).catch((error: unknown) => {
      logger.error({
        ...taskContext(task, second),
        ...failureContext(error),
        event: 'production_failed'
      })
      throw error
    })
  }
}

export async function produceForPlayer(playerId: string, second: number) {
  const player = await playerRepository.findForProduction(playerId)
  if (!player) {
    return
  }

  const bonus = computedBonus(player.perks, 'RESOURCE_PRODUCTION_BONUS')
  const updates = []
  for (const planet of player.planets.colonies) {
    if (second <= planet.lastResourceProductionTime) {
      continue
    }
    const resources = calculateResourceProduction(
      second,
      planet.resources,
      planet.lastResourceProductionTime,
      planet.resourceQuality,
      bonus
    )
    updates.push({
      updateOne: {
        filter: { _id: planet._id, ownerId: playerId },
        update: { $set: { resources, lastResourceProductionTime: second } }
      }
    })
  }
  if (updates.length) {
    await PlanetModel.bulkWrite(updates)
  }
}
