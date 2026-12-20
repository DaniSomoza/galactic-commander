import { createTask, ParentTask } from '../taskFactory'
import { FleetTypes, IFleetUnits } from '../../../domain/types/IFleet'

import { ITask, START_FLEET_TASK_TYPE, StartFleetTaskType } from '../../../domain/types/ITask'
import getSecond from '../../../domain/shared/getSecond'

type FleetDataType = {
  playerId: string
  fromPlanetId: string
  toPlanetId: string
  units: IFleetUnits[]
  resources: number
  fleetType: FleetTypes
  allUnitsInThePlanet?: boolean
  allResourcesInThePlanet?: boolean
}

function createStartFleetTask(
  universeId: string,
  fleetData: FleetDataType,
  executeTaskAt?: number,
  parent?: ParentTask
): ITask<StartFleetTaskType> {
  const {
    playerId,
    fromPlanetId,
    toPlanetId,
    units,
    resources,
    fleetType,
    allUnitsInThePlanet,
    allResourcesInThePlanet
  } = fleetData

  return createTask({
    type: START_FLEET_TASK_TYPE,

    universeId,

    data: {
      playerId,
      fromPlanetId,
      toPlanetId,
      units,
      resources,
      fleetType,
      allUnitsInThePlanet,
      allResourcesInThePlanet
    },

    executeTaskAt: executeTaskAt == null ? null : getSecond(executeTaskAt),
    parent
  })
}

export default createStartFleetTask
