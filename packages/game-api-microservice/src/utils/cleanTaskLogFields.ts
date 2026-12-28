import { IPlanetDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import { ITaskDocument } from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import { IUnitDocument } from 'game-engine/dist/infrastructure/mongodb/models/UnitModel'

import { TaskLogEntryType } from '../types/TaskLog'
import cleanPlanetFields from './cleanPlanetFields'
import { TaskLogReferences } from './getTaskLogDetails'

type Entry = { task: ITaskDocument; details: TaskLogReferences }
type Documents = {
  player: IPlayerDocument
  planets: IPlanetDocument[]
  units: IUnitDocument[]
  reports: Set<string>
}

// A planet that the player has not explored only shows its coordinates.
function cleanTaskLogFields({ task, details }: Entry, documents: Documents): TaskLogEntryType {
  const { player, planets, units: catalog, reports } = documents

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
      const unit = catalog.find(({ _id, name }) => _id.toString() === unitId || name === unitName)
      return unit
        ? [{ unit: { name: unit.name, type: unit.type, isHero: unit.isHero }, amount }]
        : []
    })
  }

  const { outcome, reason, battle, reportId, explorationMessageId } = task.result ?? {}
  // the link to a report disappears when the player deletes its message
  const findReport = (id?: string) => (id && reports.has(id) ? id : undefined)
  const { departed, fate, losses, landed, loot, delivered, refund, level } = task.result ?? {}

  // a departure can take less or more than its order
  const departure = departed ?? details
  const isUnitsChanged = !!departed && !hasSameUnits(details.units, departed.units)
  const isCargoChanged = !!departed && details.resources !== departed.resources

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
      resources: departure.resources,
      deposit: details.deposit,
      resourceCost: details.resourceCost,
      duration: details.duration,
      alliance: details.alliance,
      units: findUnits(departure.units),
      requested:
        isUnitsChanged || isCargoChanged
          ? {
              units: isUnitsChanged ? findUnits(details.units) : undefined,
              resources: isCargoChanged ? details.resources : undefined
            }
          : undefined,
      researches: details.researches?.flatMap(({ researchId, researchName }) => {
        const research = player.race.researches.find(
          ({ _id, name }) => _id.toString() === researchId || name === researchName
        )
        return research ? [{ name: research.name }] : []
      })
    },
    result: {
      outcome,
      reason,
      battle,
      reportId: findReport(reportId),
      explorationMessageId: findReport(explorationMessageId),
      fate,
      losses: findUnits(losses),
      landed: findUnits(landed),
      loot,
      delivered,
      refund,
      level
    }
  }
}

export default cleanTaskLogFields

type Units = NonNullable<TaskLogReferences['units']>

function hasSameUnits(requested: Units = [], departed: Units) {
  return (
    requested.length === departed.length &&
    departed.every(({ unitName, amount }) =>
      requested.some((order) => order.unitName === unitName && order.amount === amount)
    )
  )
}
