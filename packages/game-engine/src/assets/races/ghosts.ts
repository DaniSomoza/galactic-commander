import {
  DEFAULT_ALLOWED_PLANETS,
  DEFAULT_INITIAL_RESOURCES,
  DEFAULT_RESOURCE_NAME,
  IRace
} from '../../domain/types/IRace'
import { ghostResearches } from '../researches/researches'
import ghostUnits from '../units/ghosts/ghostUnits'

const GHOSTS_INTERGALACTIC_TRAVEL_THRESHOLD = 6
const GHOSTS_FLEET_ENERGY = 1_100
const GHOSTS_TROOPS_POPULATION = 60

const ghosts: IRace = {
  name: 'GHOSTS_RACE_NAME',
  description: 'GHOSTS_RACE_DESCRIPTION',
  tags: ['Aggressive', 'Stealth'],
  maxPlanetsAllowed: DEFAULT_ALLOWED_PLANETS,
  baseFleetEnergy: GHOSTS_FLEET_ENERGY,
  baseTroopsPopulation: GHOSTS_TROOPS_POPULATION,
  baseResources: DEFAULT_INITIAL_RESOURCES,
  resourceName: DEFAULT_RESOURCE_NAME,
  intergalacticTravelThreshold: GHOSTS_INTERGALACTIC_TRAVEL_THRESHOLD,

  researches: ghostResearches,

  units: ghostUnits,

  specials: [],

  bonus: {
    STEALTH_FLEETS_BONUS: true
  }
}

export default ghosts
