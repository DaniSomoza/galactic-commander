import { AxiosResponse } from 'axios'

import {
  RESEARCH_CANCEL_PATH,
  RESEARCH_PATH,
  RESEARCH_QUEUE_PATH
} from 'game-api-microservice/src/routes/constants'
import {
  cancelResearchResponseType,
  startResearchResponseType,
  updateResearchQueueResponseType
} from 'game-api-microservice/src/types/Research'

import Api from '../Api'

const gameBaseEndpoint = import.meta.env.VITE_GAME_SERVICE_ORIGIN

export async function startResearch(
  researchName: string
): Promise<AxiosResponse<startResearchResponseType>> {
  const startResearchEndpoint = `${gameBaseEndpoint}${RESEARCH_PATH}`

  const payload = { researchName }

  return await Api.post<startResearchResponseType, typeof payload>(startResearchEndpoint, payload)
}

export async function updateResearchQueue(
  researchQueue: string[]
): Promise<AxiosResponse<updateResearchQueueResponseType>> {
  const updateResearchQueueEndpoint = `${gameBaseEndpoint}${RESEARCH_QUEUE_PATH}`

  const payload = { researchQueue }

  return Api.post<updateResearchQueueResponseType, typeof payload>(
    updateResearchQueueEndpoint,
    payload
  )
}

export async function cancelResearch(
  taskId: string
): Promise<AxiosResponse<cancelResearchResponseType>> {
  const cancelResearchEndpoint = `${gameBaseEndpoint}${RESEARCH_CANCEL_PATH}`

  const payload = { taskId }

  return Api.post<cancelResearchResponseType, typeof payload>(cancelResearchEndpoint, payload)
}
