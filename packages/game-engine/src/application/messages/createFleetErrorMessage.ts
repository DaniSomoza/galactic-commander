import MessageModel, { IMessageDocument } from '../../infrastructure/mongodb/models/MessageModel'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import {
  FLEET_ERROR_MESSAGE_TYPE,
  FleetErrorMessageType,
  IMessage
} from '../../domain/types/IMessage'
import { IPlanetCoordinates } from '../../domain/types/IPlanet'
import { StartFleetTaskData } from '../../domain/types/ITask'
import { ParentTask } from '../tasks/taskFactory'
import { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'

export type FailedFleet = Pick<
  IFleetDocument,
  'playerId' | 'fleetType' | 'units' | 'resources' | 'fromPlanet' | 'toPlanet' | 'isAutomatic'
>

// creates (but not saves) a message to inform the player that a mission failed.
// Returns null if the player does not exist
async function createFleetErrorMessage(
  task: ParentTask,
  errorDetails: string,
  second: number,
  order: StartFleetTaskData | FailedFleet
): Promise<IMessageDocument<FleetErrorMessageType> | null> {
  const { playerId, fleetType, units, resources, isAutomatic } = order
  const player = await playerRepository.findForFlight(playerId)

  if (!player) {
    return null
  }

  const fromPlanet =
    'fromPlanet' in order
      ? order.fromPlanet
      : await planetRepository.findPlanetById(order.fromPlanetId)
  const toPlanet =
    'toPlanet' in order ? order.toPlanet : await planetRepository.findPlanetById(order.toPlanetId)

  const fleetErrorMessage: IMessage<FleetErrorMessageType> = {
    playerId: player._id.toString(),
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
      failedAt: second,
      isAutomatic
    }
  }

  return new MessageModel(fleetErrorMessage) as IMessageDocument<FleetErrorMessageType>
}

export default createFleetErrorMessage

function copyCoordinates({ galaxy, sector, system, planet }: IPlanetCoordinates) {
  return { galaxy, sector, system, planet }
}
