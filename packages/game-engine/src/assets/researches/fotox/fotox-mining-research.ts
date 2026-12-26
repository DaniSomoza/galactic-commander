import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_MINING_RESEARCH: IResearch = {
  name: 'FOTOX_MINING_RESEARCH_NAME',
  description: 'FOTOX_MINING_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 150,
  bonus: { RESOURCE_PRODUCTION_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_MINING_RESEARCH
