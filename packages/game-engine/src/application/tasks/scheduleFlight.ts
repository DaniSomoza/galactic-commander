import {
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskType,
  StartFleetTaskData
} from '../../domain/types/ITask'
import FleetModel from '../../infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import getTaskModel from '../../infrastructure/mongodb/models/TaskModel'
import { createTask, ParentTask } from './taskFactory'

type Flight = Omit<StartFleetTaskData, 'fromPlanetId' | 'toPlanetId'> & {
  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
  startedAt: number
  arriveAt: number
  isReturning: boolean
  isRecalled?: boolean
  stationedAt?: number
}

export default async function scheduleFlight(
  parent: ParentTask,
  flight: Flight,
  fleet = new FleetModel()
) {
  const Task = getTaskModel<FinishFleetTaskType>()
  const arrival = new Task(
    createTask({
      type: FINISH_FLEET_TASK_TYPE,
      data: { fleetId: String(fleet._id) },
      parent,
      playerId: flight.playerId,
      flight: {
        fromPlanetId: String(flight.fromPlanet._id),
        toPlanetId: String(flight.toPlanet._id),
        fleetType: flight.fleetType,
        units: flight.units.map(({ unit, amount }) => ({ unitName: unit.name, amount })),
        resources: flight.resources,
        deposit: flight.deposit,
        isAutomatic: flight.isAutomatic,
        isReturning: flight.isReturning,
        isRecalled: flight.isRecalled
      },
      isCancellable: true,
      executeTaskAt: flight.arriveAt
    })
  )
  fleet.set({
    ...flight,
    duration: flight.arriveAt - flight.startedAt,
    isRecalled: flight.isRecalled ?? false,
    isAutomatic: flight.isAutomatic ?? false,
    isStationed: false,
    isFinished: false,
    taskId: String(arrival._id)
  })
  await arrival.save()
  await fleet.save()
  return [arrival]
}
