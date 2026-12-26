import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_RESEARCH_RESEARCH: IResearch = {
  name: 'HUMAN_RESEARCH_RESEARCH_NAME',
  description: 'HUMAN_RESEARCH_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 200,
  bonus: {
    RESEARCH_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_RESEARCH_RESEARCH
