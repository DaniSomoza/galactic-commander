import type { Invitation } from 'game-engine/dist/domain/types/IAlliance'
import type { BattleReference } from 'game-engine/dist/domain/combat/resolveBattle'
import { IMessageDocument } from 'game-engine/dist/infrastructure/mongodb/models/MessageModel'
import {
  ConquestMessageData,
  EXPLORATION_REPORT_MESSAGE_TYPE,
  ExplorationReportMessageData,
  FLEET_ERROR_MESSAGE_TYPE,
  FleetErrorMessageData
} from 'game-engine/dist/domain/types/IMessage'

import {
  MessageType,
  ExplorationReportMessageDataType,
  FleetErrorMessageDataType
} from '../types/Message'
import cleanUnitFields from './cleanUnitFields'

function cleanMessageFields(message: IMessageDocument, second: number): MessageType {
  const { _id, type, isRead, createdAt } = message

  const baseMessage = {
    messageId: _id.toString(),
    isRead,
    createdAt
  }

  if (type === 'ALLIANCE_INVITATION') {
    const { name, sender, expiresAt, accepted } = message.data as Invitation
    return {
      ...baseMessage,
      type,
      data: { name, sender, expiresAt, accepted, expired: second >= expiresAt }
    }
  }
  if (type === 'BATTLE_REPORT_MESSAGE') {
    const { reportId, planet, loot, resourcesLost } = message.data as BattleReference
    return {
      ...baseMessage,
      type,
      data: {
        reportId,
        planet,
        resourcesLost,
        loot: loot?.map(({ origin, resources }) => ({ origin, resources }))
      }
    }
  }
  if (type === 'CONQUEST_MESSAGE') {
    const { planet, coordinates, conqueror, endsAt, status, reason } =
      message.data as ConquestMessageData
    return {
      ...baseMessage,
      type,
      data: { planet, coordinates, conqueror, endsAt, status, reason }
    }
  }
  if (type === FLEET_ERROR_MESSAGE_TYPE) {
    return {
      ...baseMessage,
      type,
      data: cleanFleetErrorData(message.data as FleetErrorMessageData)
    }
  }

  return {
    ...baseMessage,
    type: EXPLORATION_REPORT_MESSAGE_TYPE,
    data: cleanExplorationReportData(message.data as ExplorationReportMessageData)
  }
}

export default cleanMessageFields

function cleanFleetErrorData(data: FleetErrorMessageData): FleetErrorMessageDataType {
  const {
    taskId,
    fleetType,
    fromPlanetCoordinates,
    toPlanetCoordinates,
    units,
    resources,
    errorDetails,
    failedAt,
    isAutomatic
  } = data

  return {
    taskId,
    fleetType,
    fromPlanetCoordinates,
    toPlanetCoordinates,
    units: units.map(({ unitName, amount }) => ({ unitName, amount })),
    resources,
    errorDetails,
    failedAt,
    isAutomatic
  }
}

function cleanExplorationReportData(
  data: ExplorationReportMessageData
): ExplorationReportMessageDataType {
  const { fleetId, fromPlanetCoordinates, planet, units, exploredAt } = data

  return {
    fleetId,
    fromPlanetCoordinates,
    exploredAt,
    planet: {
      name: planet.name,
      description: planet.description,
      imgUrl: planet.imgUrl,
      coordinates: planet.coordinates,
      resources: planet.resources,
      resourceQuality: planet.resourceQuality,
      isSpecial: planet.isSpecial,
      isPrincipal: planet.isPrincipal,
      isUnderConquer: planet.isUnderConquer,
      specials: planet.specials,
      owner: planet.owner
    },
    units: units.map((playerUnits) => ({
      playerId: playerUnits.playerId,
      username: playerUnits.username,
      orbit: playerUnits.orbit,
      raceName: playerUnits.raceName,
      units: playerUnits.units.map(({ unit, amount }) => ({
        unit: cleanUnitFields({
          ...unit,
          // research requirements are not relevant in the reports
          requirements: { researches: [] }
        }),
        amount
      })),
      invisibleUnits: playerUnits.invisibleUnits || 0
    }))
  }
}
