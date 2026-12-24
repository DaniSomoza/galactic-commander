import PlanetModel from '../../infrastructure/mongodb/models/PlanetModel'
import { ITaskDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { Transaction } from '../tasks/taskExecutor'
import { logger, failureContext } from '../../infrastructure/logging/engineLogger'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import calculateResourceProduction from '../../domain/resources/calculateResourceProduction'
import computedBonus from '../../domain/bonus/computedBonus'

// Production precedes the handlers. A retry of the same second must not pay twice or
// move a planet clock backwards. Read all bonuses and due colonies in the same transaction.
export default async function processResourceProduction(
  tasks: ITaskDocument[],
  second: number,
  transact: Transaction
) {
  const owners = new Set<string>()
  for (const { data } of tasks) {
    if ('playerId' in data) {
      owners.add(data.playerId)
    }
  }
  if (!owners.size) {
    return
  }
  await transact(() => produceForPlayers([...owners], second)).catch((error: unknown) => {
    logger.error({
      event: 'production_failed',
      second,
      players: owners.size,
      ...failureContext(error)
    })
    throw error
  })
}

export async function produceForPlayers(playerIds: string[], second: number) {
  if (!playerIds.length) {
    return
  }
  const players = await playerRepository.findForProduction(playerIds, second)
  const updates = []
  for (const player of players) {
    const playerId = String(player._id)
    const bonus = computedBonus(player.perks, 'RESOURCE_PRODUCTION_BONUS')
    for (const planet of player.planets.colonies) {
      if (planet.ownerId !== playerId) {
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
  }
  if (updates.length) {
    await PlanetModel.bulkWrite(updates)
  }
}
