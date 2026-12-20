import getRandomPlanet from '../../domain/planets/getRandomPlanet'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import raceRepository from '../../infrastructure/mongodb/repositories/raceRepository'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import GameEngineError from '../../domain/errors/GameEngineError'
import universeRepository from '../../infrastructure/mongodb/repositories/universeRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import getPlanetImgUrl from '../../domain/planets/getPlanetImgUrl'
import { NewPlayerTaskType } from '../../domain/types/ITask'
import { IPlayer } from '../../domain/types/IPlayer'

async function processCreateNewPlayerTask(
  task: ITaskTypeDocument<NewPlayerTaskType>,
  second: number
) {
  // get all the required data from DB (sequential queries: the task runs in a transaction)
  const availablePrincipalPlanets = await planetRepository.findAvailablePrincipalPlanets(
    task.universeId
  )
  const race = await raceRepository.findRaceById(task.data.raceId)
  const universe = await universeRepository.findUniverseById(task.universeId)
  const playerAlreadyExists = await playerRepository.existsByUsername(
    task.data.username,
    task.universeId
  )

  if (availablePrincipalPlanets.length === 0) {
    throw new GameEngineError('NO_HOME_PLANET')
  }

  if (!race) {
    throw new GameEngineError('INVALID_RACE')
  }

  if (!universe) {
    throw new GameEngineError('INVALID_UNIVERSE')
  }

  if (playerAlreadyExists) {
    throw new GameEngineError('PLAYER_ALREADY_CREATED')
  }

  const principalPlanet = getRandomPlanet(availablePrincipalPlanets)

  const newPlayerData: IPlayer = {
    user: {
      username: task.data.username,
      email: task.data.email
    },

    universeId: universe._id.toString(),

    race,

    planets: {
      principal: principalPlanet,
      colonies: [principalPlanet]
    },

    perks: [
      {
        bonus: race.bonus,
        sourceId: race._id.toString(),
        sourceName: race.name,
        type: 'Race'
      }
    ],

    researches: {
      researched: [],
      queue: []
    }
  }

  const newPlayer = new PlayerModel(newPlayerData)

  principalPlanet.ownerId = newPlayer._id.toString()
  principalPlanet.exploredBy = [newPlayer._id.toString()]
  principalPlanet.isPrincipal = true
  principalPlanet.isExplored = true
  principalPlanet.colonizedAt = second
  principalPlanet.resources = race.baseResources
  principalPlanet.resourceQuality = 100 // max value for principal planets by default
  principalPlanet.imgUrl = getPlanetImgUrl(principalPlanet.resourceQuality)
  principalPlanet.lastResourceProductionTime = second

  // we create the player before update the planet
  await newPlayer.save()
  await principalPlanet.save()
  return []
}

export default processCreateNewPlayerTask
