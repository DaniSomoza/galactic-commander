import type { AllianceView } from 'game-api-microservice/src/utils/cleanAllianceFields'
import type { AllianceCommand } from 'game-engine/src/domain/types/IAlliance'
import { ALLIANCE_PATH } from 'game-api-microservice/src/routes/constants'
import Api from '../Api'
import { getTask } from './taskEndpoints'

const url = import.meta.env.VITE_GAME_SERVICE_ORIGIN + ALLIANCE_PATH
export async function readAlliance(universeName: string) {
  return (await Api.get<{ alliance: AllianceView | null }>(url, { params: { universeName } })).data
    .alliance
}
export async function submitAlliance(universeName: string, command: AllianceCommand) {
  const body = { universeName, command }
  const { data } = await Api.post<{ taskId: string }, typeof body>(url, body)
  for (let i = 0; i < 30; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const {
      data: { task }
    } = await getTask(data.taskId)
    if (task.status === 'PROCESSED') {
      return null
    }
    if (task.status !== 'PENDING') {
      return task.errorCode ?? 'ALLY_ERROR'
    }
  }
  return 'ALLY_PENDING'
}
