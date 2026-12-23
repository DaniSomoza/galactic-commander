import { IFleetDocument } from 'game-engine/infrastructure/mongodb/models/FleetModel'
import { IPlayerDocument } from 'game-engine/infrastructure/mongodb/models/PlayerModel'

import { IncomingFleetType } from '../types/Fleets'
import cleanUnitFields from './cleanUnitFields'
import cleanPlanetFields from './cleanPlanetFields'

type Sender = { username: string; allianceName?: string; isAllied: boolean }

// Hidden units are only counted, without name, type or amount (as in exploration reports).
function cleanIncomingFleetFields(
  fleet: IFleetDocument,
  viewer: IPlayerDocument,
  sender: Sender,
  canDetectInvisibleUnits: boolean
): IncomingFleetType {
  const canSeeEverything = sender.isAllied || canDetectInvisibleUnits
  const presentUnits = fleet.units.filter(({ amount }) => amount > 0)
  const visibleUnits = presentUnits.filter(({ unit }) => canSeeEverything || !unit.isInvisible)

  return {
    fleetId: fleet._id.toString(),
    username: sender.username,
    allianceName: sender.allianceName,
    isAllied: sender.isAllied,

    fleetType: fleet.fleetType,
    isReturning: fleet.isReturning,

    fromPlanet: cleanPlanetFields(fleet.fromPlanet, viewer),
    toPlanet: cleanPlanetFields(fleet.toPlanet, viewer),

    startedAt: fleet.startedAt,
    arriveAt: fleet.arriveAt,

    units: visibleUnits.map(({ unit, amount }) => ({ amount, unit: cleanUnitFields(unit) })),
    invisibleUnits: presentUnits.length - visibleUnits.length,
    resources: sender.isAllied ? fleet.resources : undefined
  }
}

export default cleanIncomingFleetFields
