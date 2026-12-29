import {
  DEFAULT_ALLOWED_PLANETS,
  DEFAULT_INITIAL_RESOURCES,
  DEFAULT_RESOURCE_NAME,
  IRace
} from '../../domain/types/IRace'
const ELDERS_FLEET_ENERGY = 1_500
const ELDERS_TROOPS_POPULATION = 200
const ELDERS_INTERGALACTIC_TRAVEL_THRESHOLD = 6
const ELDERS_RESEARCH_BONUS = 20 // 20 %

const elders: IRace = {
  name: 'ELDERS_RACE_NAME',
  description: 'ELDERS_RACE_DESCRIPTION',
  tags: ['Aggressive', 'Scientist'],
  isAvailable: false,
  maxPlanetsAllowed: DEFAULT_ALLOWED_PLANETS,
  baseFleetEnergy: ELDERS_FLEET_ENERGY,
  baseTroopsPopulation: ELDERS_TROOPS_POPULATION,
  baseResources: DEFAULT_INITIAL_RESOURCES,
  resourceName: DEFAULT_RESOURCE_NAME,
  intergalacticTravelThreshold: ELDERS_INTERGALACTIC_TRAVEL_THRESHOLD,
  researches: [],

  units: [],

  specials: [],

  bonus: {
    RESEARCH_BONUS: ELDERS_RESEARCH_BONUS
  }
}

export default elders
