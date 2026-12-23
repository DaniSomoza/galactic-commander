import { IFleetDocument } from 'game-engine/infrastructure/mongodb/models/FleetModel'
import { IPlanetDocument } from 'game-engine/infrastructure/mongodb/models/PlanetModel'
import { IPlayerDocument } from 'game-engine/infrastructure/mongodb/models/PlayerModel'

import { ForeignUnitsType, OtherPlayerType } from '../types/Fleets'
import cleanPlanetFields from './cleanPlanetFields'
import cleanVisibleUnits from './cleanVisibleUnits'

type ForeignUnits = {
  id: string
  planet: IPlanetDocument
  units: IFleetDocument['units']
  // only fleets in orbit carry resources
  resources?: number
}

// Same visibility as incoming fleets: allies share everything, others hide cargo and hidden units.
function cleanForeignUnitsFields(
  { id, planet, units, resources }: ForeignUnits,
  viewer: IPlayerDocument,
  owner: OtherPlayerType,
  canDetectInvisibleUnits: boolean
): ForeignUnitsType {
  const isOrbit = resources !== undefined
  return {
    id,
    ...owner,
    isOrbit,
    planet: cleanPlanetFields(planet, viewer),
    ...cleanVisibleUnits(units, owner.isAllied || canDetectInvisibleUnits),
    resources: isOrbit && owner.isAllied ? resources : undefined
  }
}

export default cleanForeignUnitsFields
