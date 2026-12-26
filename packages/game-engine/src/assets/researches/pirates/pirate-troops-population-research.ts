import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_TROOPS_POPULATION_RESEARCH: IResearch = {
  name: 'PIRATE_TROOPS_POPULATION_RESEARCH_NAME',
  description: 'PIRATE_TROOPS_POPULATION_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 250,
  bonus: {},
  isTroopsPopulationResearch: true,
  isFleetEnergyResearch: false
}

export default PIRATE_TROOPS_POPULATION_RESEARCH
