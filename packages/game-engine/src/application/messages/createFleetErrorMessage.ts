import MessageModel, { IMessageDocument } from '../../infrastructure/mongodb/models/MessageModel'
import { ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import {
  FLEET_ERROR_MESSAGE_TYPE,
  FleetErrorMessageType,
  IMessage
} from '../../domain/types/IMessage'
import { IPlanetCoordinates } from '../../domain/types/IPlanet'
import { FinishFleetTaskType, StartFleetTaskType } from '../../domain/types/ITask'

// creates (but not saves) a message to inform the player that a mission failed.
// Returns null if the player does not exist
async function createFleetErrorMessage(
  task: ITaskTypeDocument<StartFleetTaskType | FinishFleetTaskType>,
  errorDetails: string,
  second: number,
  manifest: Pick<typeof task.data, 'units' | 'resources'> = task.data
): Promise<IMessageDocument<FleetErrorMessageType> | null> {
  const { playerId, fromPlanetId, toPlanetId, fleetType } = task.data

  const { units, resources } = manifest
  const player = await playerRepository.findForFlight(playerId)

  if (!player || player.universeId !== task.universeId) {
    return null
  }

  const fromPlanet = await planetRepository.findPlanetById(fromPlanetId)
  const toPlanet = await planetRepository.findPlanetById(toPlanetId)

  const fleetErrorMessage: IMessage<FleetErrorMessageType> = {
    playerId: player._id.toString(),
    universeId: player.universeId,
    type: FLEET_ERROR_MESSAGE_TYPE,
    isRead: false,
    createdAt: second,
    data: {
      taskId: task._id.toString(),
      fleetType,
      fromPlanetCoordinates: fromPlanet ? copyCoordinates(fromPlanet.coordinates) : null,
      toPlanetCoordinates: toPlanet ? copyCoordinates(toPlanet.coordinates) : null,
      units: units.map(({ unit, amount }) => ({ unitName: unit.name, amount })),
      resources,
      errorDetails,
      failedAt: second
    }
  }

  return new MessageModel(fleetErrorMessage) as IMessageDocument<FleetErrorMessageType>
}

export default createFleetErrorMessage

function copyCoordinates({ galaxy, sector, system, planet }: IPlanetCoordinates) {
  return { galaxy, sector, system, planet }
}
