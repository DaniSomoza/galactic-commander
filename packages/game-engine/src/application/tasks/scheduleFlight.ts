import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
  StartFleetTaskData
} from '../../domain/types/ITask'
import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import getTaskModel from '../../infrastructure/mongodb/models/TaskModel'
import toPlainUnit from '../../infrastructure/mongodb/toPlainUnit'
import { createTask, ParentTask } from './taskFactory'

type Flight = Omit<StartFleetTaskData, 'fromPlanetId' | 'toPlanetId'> & {
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  startedAt: number
  arriveAt: number
  isReturning: boolean
  stationedAt?: number
}

// Both legs persist the same manifest in the fleet and its linked arrival task.
export default async function scheduleFlight(
  parent: ParentTask & { universeId: string },
  flight: Flight,
  fleet = new FleetModel()
) {
  const { fromPlanet, toPlanet, startedAt, arriveAt, stationedAt, ...manifest } = flight
  const Task = getTaskModel<FinishFleetTaskType>()
  const arrival = new Task(
    createTask({
      type: FINISH_FLEET_TASK_TYPE,
      universeId: parent.universeId,
      data: {
        ...manifest,
        units: manifest.units.map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
        fromPlanetId: String(fromPlanet._id),
        toPlanetId: String(toPlanet._id),
        arriveAt,
        fleetId: String(fleet._id)
      },
      parent,
      isCancellable: true,
      executeTaskAt: arriveAt
    })
  )
  fleet.set({
    ...manifest,
    fromPlanet,
    toPlanet,
    startedAt,
    arriveAt,
    stationedAt,
    duration: arriveAt - startedAt,
    isStationed: false,
    isFinished: false,
    taskId: String(arrival._id)
  })
  await arrival.save()
  await fleet.save()
  return [arrival]
}
