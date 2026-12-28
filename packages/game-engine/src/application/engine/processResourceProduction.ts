import PlanetModel, { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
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
      updates.push(productionUpdate(planet, second, bonus))
    }
  }
  if (updates.length) {
    await PlanetModel.bulkWrite(updates)
  }
}

// Neutral planets only need it before their stock is looted or they change owner. The caller
// has read them in the same transaction.
export async function produceForNeutralPlanets(planets: IPlanetDocument[], second: number) {
  const updates = planets
    .filter((planet) => !planet.ownerId && planet.lastResourceProductionTime < second)
    .map((planet) => productionUpdate(planet, second))
  if (updates.length) {
    await PlanetModel.bulkWrite(updates)
  }
}

type ProducingPlanet = Pick<
  IPlanetDocument,
  '_id' | 'ownerId' | 'resources' | 'lastResourceProductionTime' | 'resourceQuality'
>

function productionUpdate(planet: ProducingPlanet, second: number, bonus?: number) {
  const resources = calculateResourceProduction(
    second,
    planet.resources,
    planet.lastResourceProductionTime,
    planet.resourceQuality,
    bonus
  )
  return {
    updateOne: {
      filter: { _id: planet._id, ownerId: planet.ownerId },
      update: { $set: { resources, lastResourceProductionTime: second } }
    }
  }
}
