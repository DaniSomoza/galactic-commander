import { IPlayerDocument } from '../../infrastructure/mongodb/models/PlayerModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { UnitTypes } from '../../domain/types/IUnit'
import getFirstUnitInTheBuildQueue from '../../domain/units/getFirstUnitInTheBuildQueue'
import { buildUnitsType } from '../../domain/units/buildQueues'
import { ParentTask } from './taskFactory'
import createStartBuildUnitsTask from './factories/createStartBuildUnitsTask'
import createStartResearchTask from './factories/createStartResearchTask'

// Both finish and rejection paths consume the same queue. Persist the updated owner
// and child together, inside the caller's transaction.
export function nextResearch(player: IPlayerDocument, second: number, parent: ParentTask) {
  const queue = player.researches.queue
  const research = player.race.researches.find((item) => item.name === queue[0])
  if (!research) {
    return
  }
  queue.shift()
  return createStartResearchTask(
    player.universeId,
    player._id.toString(),
    research._id.toString(),
    second,
    parent
  )
}

export function nextBuild(
  player: IPlayerDocument,
  planet: IPlanetDocument,
  type: UnitTypes,
  second: number,
  parent: ParentTask
) {
  const queue = planet.unitBuild[buildUnitsType[type]].queue
  const item = queue[0]
  const unit = getFirstUnitInTheBuildQueue(player, planet, item)
  if (!unit || !item) {
    return
  }
  queue.shift()
  return createStartBuildUnitsTask(
    player.universeId,
    player._id.toString(),
    planet._id.toString(),
    unit._id.toString(),
    item.amount,
    second,
    parent
  )
}
