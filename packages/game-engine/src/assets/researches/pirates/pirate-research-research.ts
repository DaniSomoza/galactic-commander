import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_RESEARCH_RESEARCH: IResearch = {
  name: 'PIRATE_RESEARCH_RESEARCH_NAME',
  description: 'PIRATE_RESEARCH_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 200,
  bonus: {
    RESEARCH_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default PIRATE_RESEARCH_RESEARCH
