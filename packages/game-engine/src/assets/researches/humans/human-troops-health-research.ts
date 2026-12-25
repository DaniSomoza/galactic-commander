import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_TROOPS_HEALTH_RESEARCH: IResearch = {
  name: 'HUMAN_TROOPS_HEALTH_RESEARCH_NAME',
  description: 'HUMAN_TROOPS_HEALTH_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 100,
  bonus: {
    TROOPS_HEALTH_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_TROOPS_HEALTH_RESEARCH
