import type { TaskHandler } from './taskRegistry'
import { STOP_EXPLORATION_TASK_TYPE } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'

// The probe completes its flight as a normal exploration and does not leave again.
const stopExploration: TaskHandler<typeof STOP_EXPLORATION_TASK_TYPE> = async (task) => {
  const { playerId, fleetId, finishTaskId } = task.data
  const fleet = await fleetRepository.findFleetById(fleetId)

  if (
    !fleet ||
    fleet.playerId !== playerId ||
    fleet.taskId !== finishTaskId ||
    fleet.isFinished ||
    !fleet.isAutomatic
  ) {
    throw new GameEngineError('EXPLORATION_NOT_AUTOMATIC')
  }

  fleet.isAutomatic = false
  await fleet.save()
  return []
}

export default stopExploration
