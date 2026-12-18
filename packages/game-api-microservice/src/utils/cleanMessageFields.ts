import { IMessageDocument } from 'game-engine/dist/models/MessageModel'
import { ExplorationReportMessageData } from 'game-engine/dist/types/IMessage'

import { MessageType, ExplorationReportMessageDataType } from '../types/Message'
import cleanUnitFields from './cleanUnitFields'

function cleanMessageFields(message: IMessageDocument): MessageType {
  const { _id, type, data, isRead, createdAt } = message

  return {
    messageId: _id.toString(),
    type,
    data: cleanExplorationReportData(data),
    isRead,
    createdAt
  }
}

export default cleanMessageFields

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
