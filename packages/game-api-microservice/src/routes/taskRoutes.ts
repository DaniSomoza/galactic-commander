import { Route } from '../configuration/Server'
import taskController from '../controllers/taskController'
import { TASK_PATH, TASKS_PATH } from './constants'

const getTaskRoute: Route = {
  url: TASK_PATH,
  method: 'GET',
  handler: taskController.getTask
}

const getTasksRoute: Route = {
  url: TASKS_PATH,
  method: 'GET',
  handler: taskController.getTasks
}

const taskRoutes = [getTaskRoute, getTasksRoute]

export default taskRoutes
