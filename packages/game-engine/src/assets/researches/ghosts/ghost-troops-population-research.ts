import { IResearch } from '../../../domain/types/IResearch'

const GHOST_TROOPS_POPULATION_RESEARCH: IResearch = {
  name: 'GHOST_TROOPS_POPULATION_RESEARCH_NAME',
  description: 'GHOST_TROOPS_POPULATION_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 230,
  bonus: {},
  isTroopsPopulationResearch: true,
  isFleetEnergyResearch: false
}

export default GHOST_TROOPS_POPULATION_RESEARCH
