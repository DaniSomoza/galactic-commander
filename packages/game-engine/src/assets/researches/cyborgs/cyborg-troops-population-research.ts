import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_TROOPS_POPULATION_RESEARCH: IResearch = {
  name: 'CYBORG_TROOPS_POPULATION_RESEARCH_NAME',
  description: 'CYBORG_TROOPS_POPULATION_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 210_000,
  resourceCost: 200,
  bonus: {},
  isTroopsPopulationResearch: true,
  isFleetEnergyResearch: false
}

export default CYBORG_TROOPS_POPULATION_RESEARCH
