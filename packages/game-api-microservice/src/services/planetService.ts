import { createTask } from 'game-engine/dist/application/tasks/taskFactory'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import { ABANDON_PLANET_TASK_TYPE } from 'game-engine/dist/domain/types/ITask'
import {
  findAllianceNames,
  findSideMembers
} from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import playerRepository from 'game-engine/dist/infrastructure/mongodb/repositories/playerRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'
import ConflictError from 'auth-microservice/dist/errors/ConflictError'
import NotFoundError from 'auth-microservice/dist/errors/NotFoundError'

import findPlayer from './findPlayer'
import findConquests from './findConquests'
import {
  AbandonPlanetData,
  abandonPlanetResponseType,
  ExploredPlanetsQuery,
  getExploredPlanetsResponseType,
  PlanetOwnerType,
  PlanetTab
} from '../types/Planet'
import cleanPlanetFields from '../utils/cleanPlanetFields'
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

export const EXPLORED_PLANETS_PER_PAGE = 12

// Only planets explored by the player. A special planet is also in the tab of its owner.
async function getExploredPlanets({
  username,
  tab,
  page
}: ExploredPlanetsQuery & { username: string }): Promise<getExploredPlanetsResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()
  const members = await findSideMembers(playerId)

  const filters: Record<PlanetTab, Parameters<typeof planetRepository.findExploredPlanets>[1]> = {
    OWN: { ownerId: playerId },
    ALLY: { ownerId: { $in: members.filter((memberId) => memberId !== playerId) } },
    ENEMY: { ownerId: { $nin: [null, ...members] } },
    NEUTRAL: { ownerId: null },
    SPECIAL: { isSpecial: true }
  }
  const { planets, total } = await planetRepository.findExploredPlanets(playerId, filters[tab], {
    skip: (page - 1) * EXPLORED_PLANETS_PER_PAGE,
    limit: EXPLORED_PLANETS_PER_PAGE
  })
  const conquests = await findConquests(planets)
  const owners = await findOwners(planets.flatMap(({ ownerId }) => ownerId ?? []))

  return {
    planets: planets.map((planet) => ({
      ...cleanPlanetFields(planet, player),
      conquests: conquests.get(planet._id.toString()),
      owner: owners.get(planet.ownerId ?? '')
    })),
    total,
    pages: Math.ceil(total / EXPLORED_PLANETS_PER_PAGE)
  }
}

async function findOwners(ownerIds: string[]) {
  const owners = new Map<string, PlanetOwnerType>()
  if (!ownerIds.length) {
    return owners
  }
  const usernames = await playerRepository.findUsernames([...new Set(ownerIds)])
  const allianceNames = await findAllianceNames([...usernames.keys()])
  for (const [ownerId, username] of usernames) {
    owners.set(ownerId, { username, allianceName: allianceNames.get(ownerId) })
  }
  return owners
}

export default { abandonPlanet, getExploredPlanets }
