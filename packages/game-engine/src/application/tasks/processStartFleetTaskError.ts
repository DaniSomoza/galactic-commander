import GameEngineError from '../../domain/errors/GameEngineError'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import { StartFleetTaskType } from '../../domain/types/ITask'
import createFleetErrorMessage from '../messages/createFleetErrorMessage'

// the fleet could not depart: the player receives a message with the error
async function processStartFleetTaskError(
  task: ITaskTypeDocument<StartFleetTaskType>,
  error: GameEngineError,
  second: number
) {
  const fleetErrorMessage = await createFleetErrorMessage(task, error.message, second, task.data)

  return fleetErrorMessage?.save()
}

export default processStartFleetTaskError
