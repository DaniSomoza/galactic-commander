import type { TaskHandler } from './taskRegistry'
import addTaskResult from './addTaskResult'
import startFleet from './startFleet'
import { START_FLEET_TASK_TYPE } from '../../domain/types/ITask'

const processStartFleetTask: TaskHandler<typeof START_FLEET_TASK_TYPE> = async (task, second) => {
  const children = await startFleet(task, task.data, second)
  const { units, resources } = children[0].flight!
  addTaskResult(task, { departed: { units, resources } })
  return children
}

export default processStartFleetTask
