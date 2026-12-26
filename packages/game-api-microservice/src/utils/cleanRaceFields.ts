import { IRaceDocument } from 'game-engine/infrastructure/mongodb/models/RaceModel'

import { RaceType } from '../types/Race'
import cleanUnitFields from './cleanUnitFields'
import cleanResearchFields from './cleanResearchFields'

function cleanRaceFields(race: IRaceDocument): RaceType {
  const {
    name,
    description,
    tags,
    isAvailable,
    maxPlanetsAllowed,
    baseFleetEnergy,
    baseTroopsPopulation,
    baseResources,
    resourceName,
    intergalacticTravelThreshold,
    researches,
    bonus,
    specials,
    units
  } = race

  return {
    name,
    description,
    tags,
    isAvailable: isAvailable !== false,
    maxPlanetsAllowed,
    baseFleetEnergy,
    baseTroopsPopulation,
    baseResources,
    resourceName,
    intergalacticTravelThreshold,
    researches: researches.map(cleanResearchFields),
    units: units.filter((unit) => !unit.isSpecial).map(cleanUnitFields),
    specials,
    bonus
  }
}

export default cleanRaceFields
