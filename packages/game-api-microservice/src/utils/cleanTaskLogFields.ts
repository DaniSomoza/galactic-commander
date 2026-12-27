import { IPlanetDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import { ITaskDocument } from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import { IUnitDocument } from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'

import { TaskLogEntryType } from '../types/TaskLog'
import cleanPlanetFields from './cleanPlanetFields'
import cleanResearchFields from './cleanResearchFields'
import cleanUnitFields from './cleanUnitFields'
import { TaskLogReferences } from './getTaskLogDetails'

type Entry = { task: ITaskDocument; details: TaskLogReferences }
type Documents = { player: IPlayerDocument; planets: IPlanetDocument[]; units: IUnitDocument[] }

// A planet that the player has not explored only shows its coordinates.
function cleanTaskLogFields({ task, details }: Entry, documents: Documents): TaskLogEntryType {
  const { player, planets, units } = documents

  function findPlanet(planetId?: string) {
    const planet = planets.find(({ _id }) => _id.toString() === planetId)
    if (!planet) {
      return undefined
    }
    const { name, imgUrl, coordinates } = cleanPlanetFields(planet, player)
    return { name, imgUrl, coordinates }
  }

  function findUnits(references: TaskLogReferences['units']) {
    return references?.flatMap(({ unitId, unitName, amount }) => {
      const unit = units.find(({ _id, name }) => _id.toString() === unitId || name === unitName)
      // the requirements are not relevant in the log
      return unit
        ? [
            {
              unit: cleanUnitFields({ ...unit.toObject(), requirements: { researches: [] } }),
              amount
            }
          ]
        : []
    })
  }

  const { outcome, reason, battle, reportId, explorationMessageId } = task.result ?? {}
  const { losses, loot, delivered, refund, level } = task.result ?? {}

  return {
    taskId: task._id.toString(),
    type: task.type,
    status: task.status,
    createdAt: task.createdAt.getTime(),
    executeTaskAt: task.executeTaskAt ?? null,
    processedAt: task.processedAt ?? null,
    errorDetails: task.errorDetails ?? null,
    details: {
      planet: findPlanet(details.planetId),
      fromPlanet: findPlanet(details.fromPlanetId),
      toPlanet: findPlanet(details.toPlanetId),
      fleetType: details.fleetType,
      isReturning: details.isReturning,
      isRecalled: details.isRecalled,
      isAutomatic: details.isAutomatic,
      resources: details.resources,
      deposit: details.deposit,
      resourceCost: details.resourceCost,
      duration: details.duration,
      alliance: details.alliance,
      units: findUnits(details.units),
      researches: details.researches?.flatMap(({ researchId, researchName }) => {
        const research = player.race.researches.find(
          ({ _id, name }) => _id.toString() === researchId || name === researchName
        )
        return research ? [cleanResearchFields(research)] : []
      })
    },
    result: {
      outcome,
      reason,
      battle,
      reportId,
      explorationMessageId,
      losses: findUnits(losses),
      loot,
      delivered,
      refund,
      level
    }
  }
}

export default cleanTaskLogFields
