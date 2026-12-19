import MessageModel, { IMessageDocument } from '../../models/MessageModel'
import { ITaskTypeDocument } from '../../models/TaskModel'
import playerRepository from '../../repositories/playerRepository'
import planetRepository from '../../repositories/planetRepository'
import { FLEET_ERROR_MESSAGE_TYPE, FleetErrorMessageType, IMessage } from '../../types/IMessage'
import { IPlanetCoordinates } from '../../types/IPlanet'
import { StartFleetTaskType } from '../../types/ITask'

// creates (but not saves) a message to inform the player that the fleet could not depart.
// Returns null if the player does not exist
async function createFleetErrorMessage(
  task: ITaskTypeDocument<StartFleetTaskType>,
  errorDetails: string,
  second: number
): Promise<IMessageDocument<FleetErrorMessageType> | null> {
  const { playerId, fromPlanetId, toPlanetId, units, resources, fleetType } = task.data

  const player = await playerRepository.findPlayerById(playerId)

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
