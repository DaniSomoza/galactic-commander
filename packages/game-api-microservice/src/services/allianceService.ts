import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'
import players from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import { findAlliance } from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
import tasks from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import type { AllianceCommand } from 'game-engine/dist/domain/types/IAlliance'
import findPlayer from './findPlayer'
import cleanAllianceFields from '../utils/cleanAllianceFields'

export async function getAlliance(username: string, universeName: string) {
  const player = await findPlayer(username, universeName)
  const id = String(player._id)
  return { alliance: cleanAllianceFields(await findAlliance(id, player.universeId), id) }
}
export async function submitAlliance(
  username: string,
  universeName: string,
  command: AllianceCommand
) {
  const player = await findPlayer(username, universeName)
  if (
    command.action === 'invite' &&
    !(await players.existsByUsername(command.target, player.universeId))
  ) {
    throw new NotFoundError('Player not found', { code: 'ALLY_NOT_FOUND' })
  }
  const task = await tasks.saveTask(
    createTask({
      type: 'ALLIANCE_TASK',
      universeId: player.universeId,
      data: { playerId: String(player._id), command }
    })
  )
  return { taskId: String(task._id) }
}
