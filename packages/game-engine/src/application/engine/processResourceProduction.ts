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
  transact: Transaction,
  universeId: string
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
      await produceForPlayer(playerId, universeId, second)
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

export async function produceForPlayer(playerId: string, universeId: string, second: number) {
  const player = await playerRepository.findForProduction(playerId, universeId)
  if (!player || player.universeId !== universeId) {
    return
  }

  const bonus = computedBonus(player.perks, 'RESOURCE_PRODUCTION_BONUS')
  for (const planet of player.planets.colonies) {
    if (second <= planet.lastResourceProductionTime) {
      continue
    }
    planet.resources = calculateResourceProduction(
      second,
      planet.resources,
      planet.lastResourceProductionTime,
      planet.resourceQuality,
      bonus
    )
    planet.lastResourceProductionTime = second
    await planet.save()
  }
}
