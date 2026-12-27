import { ITaskDocument } from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'

import { TaskLogDetailsType } from '../types/TaskLog'

type SharedDetails = Omit<
  TaskLogDetailsType,
  'planet' | 'fromPlanet' | 'toPlanet' | 'units' | 'requested' | 'researches'
>

// The details of a task with references instead of planets, units and researches
export type TaskLogReferences = SharedDetails & {
  planetId?: string
  fromPlanetId?: string
  toPlanetId?: string
  units?: { unitId?: string; unitName?: string; amount: number }[]
  researches?: { researchId?: string; researchName?: string }[]
}

// cancelledTask is the finish task that the order cancels. The order itself does not say what it
// was about.
function getTaskLogDetails(task: ITaskDocument, cancelledTask?: ITaskDocument): TaskLogReferences {
  const { data, flight } = task

  if (cancelledTask) {
    return getTaskLogDetails(cancelledTask)
  }
  if (flight) {
    return flight
  }
  if ('command' in data) {
    const { command } = data
    return {
      alliance: {
        action: command.action,
        target: 'target' in command ? command.target : 'name' in command ? command.name : undefined
      }
    }
  }
  if ('queue' in data) {
    return 'unitType' in data
      ? {
          planetId: data.planetId,
          units: data.queue.map(({ unitName, amount }) => ({ unitName, amount }))
        }
      : { researches: data.queue.map((researchName) => ({ researchName })) }
  }
  if ('researchId' in data) {
    const researches = [{ researchId: data.researchId }]
    return 'researchDuration' in data
      ? {
          researches,
          resourceCost: data.researchResourceCost,
          duration: data.researchDuration
        }
      : { researches }
  }
  if ('build' in data) {
    const { unitId, amount } = data.build
    const details = { planetId: data.planetId, units: [{ unitId, amount }] }
    return 'duration' in data.build
      ? { ...details, resourceCost: data.build.resourceCost, duration: data.build.duration }
      : details
  }
  if ('toPlanetId' in data) {
    const { fromPlanetId, toPlanetId, fleetType, resources, deposit, isAutomatic } = data
    return {
      fromPlanetId,
      toPlanetId,
      fleetType,
      resources,
      deposit,
      isAutomatic,
      units: data.units.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
    }
  }
  // the next trip of an automatic exploration
  if ('exploredPlanetId' in data) {
    return {
      planetId: data.fromPlanetId,
      isAutomatic: true,
      units: data.units.map(({ unit, amount }) => ({ unitName: unit.name, amount }))
    }
  }
  return 'planetId' in data ? { planetId: data.planetId } : {}
}

export default getTaskLogDetails
