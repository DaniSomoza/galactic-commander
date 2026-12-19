import { ITaskTypeDocument } from '../../models/TaskModel'
import { StartFleetTaskType } from '../../types/ITask'
import createFleetErrorMessage from '../messages/createFleetErrorMessage'

// the fleet could not depart: the player receives a message with the error
async function processStartFleetTaskError(
  task: ITaskTypeDocument<StartFleetTaskType>,
  errorDetails: string,
  second: number
) {
  const fleetErrorMessage = await createFleetErrorMessage(task, errorDetails, second)

  return fleetErrorMessage?.save()
}

export default processStartFleetTaskError
