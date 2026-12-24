import type { TaskHandler } from './taskRegistry'
import scheduleFlight from './scheduleFlight'
import { RECALL_FLEET_TASK_TYPE } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import getRecallDuration from '../../domain/fleets/getRecallDuration'
import completionTime from '../../domain/tasks/completionTime'
import isOrderedInTime from '../../domain/tasks/isOrderedInTime'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'

// The outbound fleet ends here and a return takes its units and cargo home. Its mission never
// happens. finishTaskId identifies the flight, because an orbit reuses its fleet to depart.
const recallFleet: TaskHandler<typeof RECALL_FLEET_TASK_TYPE> = async (task, second) => {
  const { playerId, fleetId, finishTaskId } = task.data
  const fleet = await fleetRepository.findFleetById(fleetId)

  if (
    !fleet ||
    fleet.playerId !== playerId ||
    fleet.taskId !== finishTaskId ||
    fleet.isFinished ||
    fleet.isStationed ||
    fleet.isReturning
  ) {
    throw new GameEngineError('FLEET_NOT_RECALLABLE')
  }

  const isLocalMission = fleet.fromPlanet._id.equals(fleet.toPlanet._id)
  if (isLocalMission || !isOrderedInTime(task.createdAt, fleet.arriveAt)) {
    throw new GameEngineError('FLEET_NOT_RECALLABLE')
  }

  const arriveAt = completionTime(
    second,
    getRecallDuration(fleet.startedAt, second),
    'INVALID_FLEET_DURATION'
  )

  const isCancelled = await taskRepository.cancelPendingTask(finishTaskId, second)
  if (!isCancelled) {
    throw new GameEngineError('FLEET_NOT_RECALLABLE')
  }

  fleet.isFinished = true
  await fleet.save()

  return scheduleFlight(task, {
    playerId,
    fleetType: fleet.fleetType,
    units: fleet.units,
    resources: fleet.resources,
    isReturning: true,
    isRecalled: true,
    fromPlanet: fleet.toPlanet,
    toPlanet: fleet.fromPlanet,
    startedAt: second,
    arriveAt
  })
}

export default recallFleet
