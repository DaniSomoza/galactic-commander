import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import { ABANDON_PLANET_TASK_TYPE } from 'game-engine/dist/domain/types/ITask'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import findPlayer from './findPlayer'
import { AbandonPlanetData, abandonPlanetResponseType } from '../types/Planet'
import cleanTaskFields from '../utils/cleanTaskFields'

async function abandonPlanet({
  username,
  planetCoordinates
}: AbandonPlanetData & { username: string }): Promise<abandonPlanetResponseType> {
  const player = await findPlayer(username)
  const planet = await planetRepository.findPlanetByCoordinates(planetCoordinates)

  if (!planet) {
    throw new NotFoundError('invalid planet', { planetCoordinates })
  }
  // checked before the principal planet, which the response must not reveal to other players
  if (planet.ownerId !== player._id.toString()) {
    throw new ConflictError('invalid planet owner', { planetCoordinates })
  }
  if (planet.isPrincipal) {
    throw new BadRequestError('principal planets cannot be abandoned', { planetCoordinates })
  }

  // Without a date it would run at the last completed second, before a battle or a build that is
  // already due. The player cannot choose the date.
  const task = createTask({
    type: ABANDON_PLANET_TASK_TYPE,
    data: { playerId: player._id.toString(), planetId: planet._id.toString() },
    executeTaskAt: getSecond(Date.now())
  })
  return { task: cleanTaskFields(await taskRepository.saveTask(task)) }
}

export default { abandonPlanet }
