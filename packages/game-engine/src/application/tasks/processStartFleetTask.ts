import type { TaskHandler } from './taskRegistry'
import startFleet from './startFleet'
import { START_FLEET_TASK_TYPE } from '../../domain/types/ITask'

const processStartFleetTask: TaskHandler<typeof START_FLEET_TASK_TYPE> = (task, second) =>
  startFleet(task, task.data, second)

export default processStartFleetTask
