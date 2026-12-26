import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_TROOPS_HEALTH_RESEARCH: IResearch = {
  name: 'FOTOX_TROOPS_HEALTH_RESEARCH_NAME',
  description: 'FOTOX_TROOPS_HEALTH_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 130,
  bonus: { TROOPS_HEALTH_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_TROOPS_HEALTH_RESEARCH
