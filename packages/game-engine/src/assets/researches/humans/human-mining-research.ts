import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_MINING_RESEARCH: IResearch = {
  name: 'HUMAN_MINING_RESEARCH_NAME',
  description: 'HUMAN_MINING_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 150,
  bonus: {
    RESOURCE_PRODUCTION_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_MINING_RESEARCH
