import { AxiosResponse } from 'axios'

import { getTaskResponseType } from 'game-api-microservice/src/types/Task'
import { getTasksResponseType, TaskLogQuery } from 'game-api-microservice/src/types/TaskLog'
import { TASK_PATH, TASKS_PATH } from 'game-api-microservice/src/routes/constants'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export async function getTask(taskId: string): Promise<AxiosResponse<getTaskResponseType>> {
  const getTaskEndpoint = `${gameBaseEndpoint}${TASK_PATH}?taskId=${taskId}`

  return await Api.get<getTaskResponseType>(getTaskEndpoint)
}

export function getTasks(query: TaskLogQuery) {
  return Api.get<getTasksResponseType>(`${gameBaseEndpoint}${TASKS_PATH}`, { params: query })
}
