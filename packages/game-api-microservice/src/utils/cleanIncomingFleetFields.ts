import { IFleetDocument } from 'game-engine/infrastructure/mongodb/models/FleetModel'
import { IPlayerDocument } from 'game-engine/infrastructure/mongodb/models/PlayerModel'

import { IncomingFleetType, OtherPlayerType } from '../types/Fleets'
import cleanPlanetFields from './cleanPlanetFields'
import cleanVisibleUnits from './cleanVisibleUnits'

// Allies share everything. Others never show their cargo or the units the viewer cannot detect.
function cleanIncomingFleetFields(
  fleet: IFleetDocument,
  viewer: IPlayerDocument,
  sender: OtherPlayerType,
  direction: IncomingFleetType['direction'],
  canDetectInvisibleUnits: boolean
): IncomingFleetType {
  return {
    fleetId: fleet._id.toString(),
    direction,
    ...sender,

    fleetType: fleet.fleetType,
    isReturning: fleet.isReturning,

    fromPlanet: cleanPlanetFields(fleet.fromPlanet, viewer),
    toPlanet: cleanPlanetFields(fleet.toPlanet, viewer),

    startedAt: fleet.startedAt,
    arriveAt: fleet.arriveAt,

    ...cleanVisibleUnits(fleet.units, sender.isAllied || canDetectInvisibleUnits),
    resources: sender.isAllied ? fleet.resources : undefined
  }
}

export default cleanIncomingFleetFields
